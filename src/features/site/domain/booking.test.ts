import { describe, expect, it } from "vitest";

import { bookingSearch, clampGuests, initialBooking } from "./booking";
import type { BusyRange, SiteChalet } from "./types";

const chalet = (id: string, maxGuests = 6): SiteChalet => ({
  id,
  name: `Bangalô ${id}`,
  description: null,
  subtitle: null,
  highlights: [],
  maxGuests,
  baseGuests: maxGuests,
  baseNightlyRate: 550,
  checkInTime: "12:00",
  checkOutTime: "10:00",
  seasons: [],
  photos: [],
});

const chalets = [chalet("sora"), chalet("asahi", 4)];
const busy: BusyRange[] = [{ chaletId: "sora", startsOn: "2026-12-05", endsOn: "2026-12-08" }];
const TODAY = "2026-12-01";

describe("estado inicial do planejador", () => {
  it("sem parâmetros: primeiro bangalô, sem datas, 2 pessoas, mês atual", () => {
    expect(initialBooking({}, chalets, busy, TODAY)).toEqual({
      chaletId: "sora",
      checkIn: null,
      checkOut: null,
      guests: 2,
      month: "2026-12-01",
    });
  });

  it("link compartilhado válido abre a mesma seleção", () => {
    const state = initialBooking(
      { chaletId: "asahi", checkIn: "2027-01-10", checkOut: "2027-01-13", guests: 9 },
      chalets,
      busy,
      TODAY,
    );
    expect(state).toEqual({
      chaletId: "asahi",
      checkIn: "2027-01-10",
      checkOut: "2027-01-13",
      guests: 4,
      month: "2027-01-01",
    });
  });

  it("ignora datas passadas ou que atravessam noite ocupada", () => {
    expect(
      initialBooking({ checkIn: "2026-11-20", checkOut: "2026-11-22" }, chalets, busy, TODAY),
    ).toMatchObject({
      checkIn: null,
      checkOut: null,
    });
    // atravessa o dia 05: fica só a entrada
    expect(
      initialBooking({ checkIn: "2026-12-03", checkOut: "2026-12-09" }, chalets, busy, TODAY),
    ).toMatchObject({
      checkIn: "2026-12-03",
      checkOut: null,
    });
  });

  it("sem bangalô no site, não há planejador", () => {
    expect(initialBooking({}, [], busy, TODAY)).toBeNull();
  });
});

describe("pessoas e URL", () => {
  it("pessoas entre 1 e a capacidade", () => {
    expect(clampGuests(0, 6)).toBe(1);
    expect(clampGuests(8, 6)).toBe(6);
  });

  it("monta a URL do estado", () => {
    expect(
      bookingSearch({
        chaletId: "sora",
        checkIn: "2026-12-10",
        checkOut: null,
        guests: 3,
        month: "2026-12-01",
      }),
    ).toBe("?bangalo=sora&entrada=2026-12-10&pessoas=3");
  });
});
