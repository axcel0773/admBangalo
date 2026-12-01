import { describe, expect, it } from "vitest";

import {
  buildCalendarGrid,
  buildDayAgenda,
  buildDays,
  buildMonthGrid,
  nightOccupancy,
  buildPeriodAgenda,
  checkoutsByDay,
  checkoutChaletIds,
  shiftCalendarMonth,
  occupiedChaletIds,
  toBlockSegment,
  toSegment,
  type CalendarBlock,
  type CalendarStay,
} from "./domain";

const chalets = [
  { id: "ipe", name: "Bangalô Ipê", color: "#4A6B3A", max_guests: 4 },
  { id: "jabu", name: "Bangalô Jabuticaba", color: "#8B5A6B", max_guests: 2 },
];

const stay = (overrides: Partial<CalendarStay>): CalendarStay => ({
  reservation_id: "r1",
  chalet_id: "ipe",
  main_guest_name: "Maria Souza",
  check_in: "2026-11-03",
  check_out: "2026-11-06",
  guests_count: 3,
  status: "confirmed",
  payment_status: "partial",
  balance_due: 780,
  ...overrides,
});

describe("buildDays", () => {
  it("rotula dias e fins de semana", () => {
    const days = buildDays("2026-11-06", 3, "2026-11-07");
    expect(days.map((d) => [d.weekday, d.dayNumber, d.isWeekend, d.isToday])).toEqual([
      ["sex", 6, false, false],
      ["sáb", 7, true, true],
      ["dom", 8, true, false],
    ]);
  });
});

describe("toSegment", () => {
  it("ocupa só as noites (check-out não conta)", () => {
    expect(toSegment(stay({}), "2026-11-02", 14)).toMatchObject({ startIndex: 1, span: 3 });
  });

  it("corta estadias que começam antes ou terminam depois do período", () => {
    expect(toSegment(stay({ check_in: "2026-10-30", check_out: "2026-11-04" }), "2026-11-02", 7)).toMatchObject({
      startIndex: 0,
      span: 2,
      continuesFromBefore: true,
      continuesAfter: false,
    });
    expect(toSegment(stay({ check_in: "2026-11-07", check_out: "2026-11-12" }), "2026-11-02", 7)).toMatchObject({
      startIndex: 5,
      span: 2,
      continuesAfter: true,
    });
  });

  it("ignora estadias fora do período", () => {
    expect(toSegment(stay({ check_in: "2026-10-20", check_out: "2026-11-02" }), "2026-11-02", 7)).toBe(null);
  });
});

describe("buildCalendarGrid", () => {
  it("monta linhas por bangalô e soma a ocupação, sem canceladas", () => {
    const grid = buildCalendarGrid({
      chalets,
      stays: [stay({}), stay({ reservation_id: "r2", status: "cancelled", check_in: "2026-11-07", check_out: "2026-11-09" })],
      start: "2026-11-02",
      days: 14,
      today: "2026-11-03",
    });
    expect(grid.rows.map((row) => [row.chalet.id, row.segments.length])).toEqual([
      ["ipe", 1],
      ["jabu", 0],
    ]);
    expect(grid.occupiedNights).toBe(3);
    expect(grid.totalNights).toBe(28);
  });
});

describe("buildDayAgenda", () => {
  const stays = [
    stay({}),
    stay({ reservation_id: "r2", chalet_id: "jabu", main_guest_name: "Paulo", check_in: "2026-10-31", check_out: "2026-11-03" }),
    stay({ reservation_id: "r3", chalet_id: "jabu", main_guest_name: "Bruno", check_in: "2026-11-03", check_out: "2026-11-05" }),
  ];

  it("identifica chegada, troca de hóspedes e estadia em curso", () => {
    expect(buildDayAgenda(chalets, stays, "2026-11-03").map((e) => [e.chalet.id, e.state, e.stay?.main_guest_name, e.leavingStay?.main_guest_name])).toEqual([
      ["ipe", "arriving", "Maria Souza", undefined],
      ["jabu", "turnover", "Bruno", "Paulo"],
    ]);
    expect(buildDayAgenda(chalets, stays, "2026-11-04").map((e) => e.state)).toEqual(["staying", "staying"]);
    expect(buildDayAgenda(chalets, stays, "2026-11-06").map((e) => e.state)).toEqual(["leaving", "free"]);
  });

  it("mostra o bangalô bloqueado quando não há hóspede", () => {
    const block: CalendarBlock = {
      id: "b1",
      chalet_id: "jabu",
      starts_on: "2026-11-05",
      ends_on: "2026-11-08",
      reason: "Pintura",
      source: "manual",
    };
    const agenda = buildDayAgenda(chalets, stays, "2026-11-06", [block]);
    expect(agenda.map((e) => [e.chalet.id, e.state, e.block?.reason])).toEqual([
      ["ipe", "leaving", undefined],
      ["jabu", "blocked", "Pintura"],
    ]);
    // hóspede na casa vence o bloqueio
    expect(buildDayAgenda(chalets, stays, "2026-11-04", [{ ...block, starts_on: "2026-11-04" }])[1]?.state).toBe("staying");
    expect(toBlockSegment(block, "2026-11-01", 5)).toEqual({ block, startIndex: 4, span: 1 });
    expect(toBlockSegment(block, "2026-11-10", 5)).toBeNull();
    const grid = buildCalendarGrid({ chalets, stays, blocks: [block], start: "2026-11-01", days: 14, today: "2026-11-03" });
    expect(grid.rows.find((row) => row.chalet.id === "jabu")?.blocks).toEqual([{ block, startIndex: 4, span: 3 }]);
  });

  it("lista bangalôs ocupados na noite", () => {
    expect(occupiedChaletIds(stays, "2026-11-03")).toEqual(["ipe", "jabu"]);
  });
});

describe("seletor de data", () => {
  it("monta as semanas do mês começando no domingo", () => {
    const grid = buildMonthGrid("2026-11-01", "2026-11-03", "2026-11-20");
    // novembro/2026 começa num domingo e tem 30 dias: 5 semanas
    expect(grid).toHaveLength(5);
    expect(grid[0]?.[0]).toMatchObject({ date: "2026-11-01", inMonth: true });
    expect(grid[0]?.[2]).toMatchObject({ date: "2026-11-03", isToday: true });
    expect(grid[2]?.[5]).toMatchObject({ date: "2026-11-20", isSelected: true });
    expect(grid[4]?.[6]).toMatchObject({ date: "2026-12-05", inMonth: false });
  });

  it("completa com dias do mês anterior", () => {
    const grid = buildMonthGrid("2026-12-01", "2026-11-03", null);
    expect(grid[0]?.[0]).toMatchObject({ date: "2026-11-29", inMonth: false });
    expect(grid[0]?.[2]).toMatchObject({ date: "2026-12-01", inMonth: true });
    expect(grid.every((week) => week.length === 7)).toBe(true);
  });

  it("anda entre meses atravessando o ano", () => {
    expect(shiftCalendarMonth("2026-12-15", 1)).toBe("2027-01-01");
    expect(shiftCalendarMonth("2026-01-31", -1)).toBe("2025-12-01");
  });
});

describe("ocupação no seletor de data", () => {
  it("conta bangalôs por noite, sem a noite da saída, ignorando canceladas", () => {
    const occupancy = nightOccupancy(
      [
        { chalet_id: "ipe", check_in: "2026-12-10", check_out: "2026-12-12", status: "confirmed" },
        { chalet_id: "jabu", check_in: "2026-12-11", check_out: "2026-12-13", status: "pending" },
        { chalet_id: "jabu", check_in: "2026-12-20", check_out: "2026-12-22", status: "cancelled" },
      ],
      [{ chalet_id: "ipe", starts_on: "2026-12-11", ends_on: "2026-12-14" }],
      "2026-12-01",
      "2027-01-01",
    );
    expect(occupancy).toEqual({ "2026-12-10": 1, "2026-12-11": 2, "2026-12-12": 2, "2026-12-13": 1 });
  });

  it("corta no período pedido", () => {
    const occupancy = nightOccupancy(
      [{ chalet_id: "ipe", check_in: "2026-11-29", check_out: "2026-12-02", status: "confirmed" }],
      [],
      "2026-12-01",
      "2026-12-02",
    );
    expect(occupancy).toEqual({ "2026-12-01": 1 });
  });
});

describe("saídas no calendário", () => {
  const stays = [
    { chalet_id: "asahi", check_out: "2027-01-12", status: "confirmed" as const },
    { chalet_id: "sora", check_out: "2027-01-12", status: "confirmed" as const },
    { chalet_id: "sora", check_out: "2027-01-03", status: "cancelled" as const },
    { chalet_id: "asahi", check_out: "2027-03-01", status: "confirmed" as const },
  ];

  it("lista os bangalôs que saem em cada dia, sem canceladas e dentro do período", () => {
    const names = new Map([
      ["asahi", "Bangalô Asahi 03"],
      ["sora", "Bangalô Sora"],
    ]);
    expect(checkoutsByDay(stays, names, "2027-01-01", "2027-02-01")).toEqual({
      "2027-01-12": ["Bangalô Asahi 03", "Bangalô Sora"],
    });
  });

  it("ids dos bangalôs que saem no dia", () => {
    expect(checkoutChaletIds(stays, "2027-01-12")).toEqual(["asahi", "sora"]);
    expect(checkoutChaletIds(stays, "2027-01-03")).toEqual([]);
  });
});

describe("quadros do período", () => {
  const base = { guests_count: 2, payment_status: "paid" as const, balance_due: 0 };
  it("entradas, saídas e noites livres das 2 semanas", () => {
    const agenda = buildPeriodAgenda({
      chalets: [{ id: "a" }, { id: "b" }],
      stays: [
        { ...base, reservation_id: "r1", chalet_id: "a", main_guest_name: "Ana", check_in: "2026-12-27", check_out: "2027-01-02", status: "confirmed" },
        { ...base, reservation_id: "r2", chalet_id: "b", main_guest_name: "Bia", check_in: "2026-12-29", check_out: "2027-01-03", status: "confirmed" },
        { ...base, reservation_id: "r3", chalet_id: "b", main_guest_name: "Cris", check_in: "2026-12-27", check_out: "2026-12-29", status: "cancelled" },
      ],
      blocks: [{ chalet_id: "a", starts_on: "2027-01-05", ends_on: "2027-01-07" }],
      start: "2026-12-27",
      days: 14,
    });
    expect(agenda.arrivals.map((move) => [move.guestName, move.date, move.nights])).toEqual([
      ["Ana", "2026-12-27", 6],
      ["Bia", "2026-12-29", 5],
    ]);
    expect(agenda.departures.map((move) => move.date)).toEqual(["2027-01-02", "2027-01-03"]);
    expect(agenda.free[0]).toEqual({
      chaletId: "a",
      nights: 6,
      ranges: [
        { from: "2027-01-02", to: "2027-01-05" },
        { from: "2027-01-07", to: "2027-01-10" },
      ],
    });
    expect(agenda.free[1]!.ranges[0]).toEqual({ from: "2026-12-27", to: "2026-12-29" });
    expect(agenda.free[1]!.nights).toBe(9);
  });
});
