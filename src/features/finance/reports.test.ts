import { describe, expect, it } from "vitest";

import { bestMonth, buildYearReport, parseYearParam, reportTableRows, yearReportCsv, type ReportStay } from "./reports";

const stay = (over: Partial<ReportStay>): ReportStay => ({
  reservation_id: "r",
  chalet_name: "A",
  check_in: "2026-01-10",
  check_out: "2026-01-12",
  nights: 2,
  lodging_total: 1000,
  source: "direct",
  ...over,
});

describe("relatório anual", () => {
  it("ocupação e diária média do mês", () => {
    const report = buildYearReport({ year: 2026, stays: [stay({})], chaletNames: ["A", "B"] });
    const january = report.months[0]!;
    expect(january.nightsSold).toBe(2);
    expect(january.nightsAvailable).toBe(62); // 31 dias × 2 bangalôs
    expect(january.occupancy).toBeCloseTo(2 / 62);
    expect(january.averageRate).toBe(500);
    expect(report.months[1]!.nightsSold).toBe(0);
    expect(report.months[1]!.averageRate).toBe(0);
  });

  it("reparte a hospedagem entre os meses pelas noites", () => {
    const report = buildYearReport({
      year: 2026,
      stays: [stay({ check_in: "2026-01-30", check_out: "2026-02-03", nights: 4, lodging_total: 2000 })],
      chaletNames: ["A"],
    });
    expect(report.months[0]!.revenue).toBe(1000);
    expect(report.months[1]!.revenue).toBe(1000);
    expect(report.totals.revenue).toBe(2000);
  });

  it("agrupa por origem e por bangalô", () => {
    const report = buildYearReport({
      year: 2026,
      stays: [stay({}), stay({ source: "airbnb", chalet_name: "B", lodging_total: 500 }), stay({ source: "airbnb", chalet_name: "B", lodging_total: 300 })],
      chaletNames: ["A", "B"],
    });
    expect(report.sources.map((row) => [row.source, row.reservations])).toEqual([
      ["airbnb", 2],
      ["direct", 1],
    ]);
    expect(report.chalets[0]!.name).toBe("A");
    expect(report.chalets[1]!.nightsSold).toBe(4);
  });

  it("origem soma só as noites do ano, fechando com a hospedagem do ano", () => {
    const reveillon = stay({ check_in: "2026-12-27", check_out: "2027-01-02", nights: 6, lodging_total: 7000.02, source: "whatsapp" });
    const in2026 = buildYearReport({ year: 2026, stays: [reveillon], chaletNames: ["A"] });
    expect(in2026.sources).toEqual([{ source: "whatsapp", label: expect.any(String), reservations: 1, revenue: 5833.35 }]);
    expect(in2026.sources[0]!.revenue).toBe(in2026.totals.revenue);
    const in2027 = buildYearReport({ year: 2027, stays: [reveillon], chaletNames: ["A"] });
    expect(in2027.sources[0]).toMatchObject({ reservations: 0, revenue: 1166.67 });
  });

  it("sem bangalôs não divide por zero", () => {
    const report = buildYearReport({ year: 2026, stays: [], chaletNames: [] });
    expect(report.totals.occupancy).toBe(0);
    expect(report.totals.averageRate).toBe(0);
  });

  it("valida o ano da URL e gera CSV com total", () => {
    expect(parseYearParam("2025", "2026-11-05")).toBe(2025);
    expect(parseYearParam("abc", "2026-11-05")).toBe(2026);
    expect(parseYearParam("1800", "2026-11-05")).toBe(2026);
    const csv = yearReportCsv(buildYearReport({ year: 2026, stays: [stay({})], chaletNames: ["A"] }));
    expect(csv.split("\r\n")).toHaveLength(14);
    expect(csv).toContain("Total;2;365;");
  });
});

describe("relatório no computador", () => {
  const report = buildYearReport({
    year: 2026,
    stays: [
      stay({ chalet_name: "Asahi", check_in: "2026-12-27", check_out: "2027-01-02", nights: 6, lodging_total: 7000 }),
      stay({ chalet_name: "Sora", check_in: "2026-12-29", check_out: "2027-01-03", nights: 5, lodging_total: 6000 }),
    ],
    chaletNames: ["Asahi", "Sora"],
    chaletColors: { Asahi: "#5f7f8f", Sora: "#c8683a" },
  });

  it("noites de cada bangalô no mês, com a cor", () => {
    expect(report.months[11]!.byChalet).toEqual([
      { name: "Asahi", color: "#5f7f8f", nights: 5 },
      { name: "Sora", color: "#c8683a", nights: 3 },
    ]);
    expect(report.months[11]!.name).toBe("dezembro");
    expect(report.chaletCount).toBe(2);
    expect(report.reservations).toBe(2);
    expect(report.chalets.find((row) => row.name === "Sora")!.color).toBe("#c8683a");
  });

  it("melhor mês", () => {
    expect(bestMonth(report)!.name).toBe("dezembro");
    expect(bestMonth(buildYearReport({ year: 2026, stays: [], chaletNames: ["A"] }))).toBeNull();
  });

  it("meses seguidos sem reserva viram uma faixa, menos o mês atual", () => {
    const rows = reportTableRows(report.months, "2026-11-01");
    expect(rows.map((row) => (row.kind === "gap" ? `${row.from.label}-${row.to.label}` : row.row.label))).toEqual([
      "jan-out",
      "nov",
      "dez",
    ]);
  });

  it("um mês vazio sozinho continua como linha", () => {
    const rows = reportTableRows(report.months, "2026-01-01");
    expect(rows[0]).toMatchObject({ kind: "month" });
    expect(rows[1]).toMatchObject({ kind: "gap" });
  });
});
