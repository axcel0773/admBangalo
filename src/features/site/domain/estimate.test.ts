import { describe, expect, it } from "vitest";

import { estimateStay, fromPrice } from "./estimate";
import type { SiteChalet, SiteFee } from "./types";

// Dados reais de produção (01/12/2026): Sora a R$ 550, até 6 pessoas (6 inclusas), taxa de R$ 250 por estadia.
const sora: SiteChalet = {
  id: "c-sora",
  name: "Bangalô Sora",
  description: null,
  subtitle: null,
  highlights: [],
  maxGuests: 6,
  baseGuests: 6,
  baseNightlyRate: 550,
  checkInTime: "12:00",
  checkOutTime: "10:00",
  seasons: [],
  photos: [],
};
const taxa: SiteFee = {
  chaletId: null,
  name: "Taxa",
  kind: "other",
  mode: "per_stay",
  amount: 250,
};

describe("estimativa da estadia", () => {
  it("Sora, 3 noites, 2 pessoas, taxa de R$ 250: hospedagem 1.650 e total 1.900", () => {
    const result = estimateStay({
      chalet: sora,
      checkIn: "2026-12-05",
      checkOut: "2026-12-08",
      guests: 2,
      fees: [taxa],
      packages: [],
    });
    expect(result?.nights).toBe(3);
    expect(result?.lodging).toBe(1650);
    expect(result?.charges.map((line) => line.total)).toEqual([250]);
    expect(result?.total).toBe(1900);
    expect(result?.breakdown.groups).toEqual([{ label: null, nights: 3, rate: 550 }]);
    expect(result?.belowMinNights).toBe(false);
    expect(result?.matchingPackage).toBeNull();
  });

  it("temporada com mínimo de 3 noites e estadia de 2: avisa", () => {
    const withSeason: SiteChalet = {
      ...sora,
      seasons: [
        {
          id: "s1",
          chalet_id: "c-sora",
          label: "Réveillon",
          start: "2026-12-29",
          end: "2027-01-03",
          nightly_rate: 700,
          min_nights: 3,
        },
      ],
    };
    const result = estimateStay({
      chalet: withSeason,
      checkIn: "2026-12-30",
      checkOut: "2027-01-01",
      guests: 2,
      fees: [],
      packages: [],
    });
    expect(result?.lodging).toBe(1400);
    expect(result?.minNights).toBe(3);
    expect(result?.belowMinNights).toBe(true);
  });

  it("sem temporada, com mínimo geral de 2: uma noite fica abaixo do mínimo", () => {
    const result = estimateStay({
      chalet: sora,
      checkIn: "2026-12-05",
      checkOut: "2026-12-06",
      guests: 2,
      fees: [],
      packages: [],
      minNights: 2,
    });
    expect(result?.minNights).toBe(2);
    expect(result?.belowMinNights).toBe(true);
  });

  it("temporada com 3 noites e mínimo geral de 2: vale o maior", () => {
    const withSeason: SiteChalet = {
      ...sora,
      seasons: [
        {
          id: "s1",
          chalet_id: "c-sora",
          label: "Réveillon",
          start: "2026-12-29",
          end: "2027-01-03",
          nightly_rate: 700,
          min_nights: 3,
        },
      ],
    };
    const result = estimateStay({
      chalet: withSeason,
      checkIn: "2026-12-30",
      checkOut: "2027-01-02",
      guests: 2,
      fees: [],
      packages: [],
      minNights: 2,
    });
    expect(result?.minNights).toBe(3);
    expect(result?.belowMinNights).toBe(false);
  });

  it("taxa medida fica fora do total, como 'cobrada pelo consumo'", () => {
    const energia: SiteFee = {
      chaletId: null,
      name: "Energia",
      kind: "energy",
      mode: "metered",
      amount: 0.95,
    };
    const result = estimateStay({
      chalet: sora,
      checkIn: "2026-12-05",
      checkOut: "2026-12-07",
      guests: 2,
      fees: [taxa, energia],
      packages: [],
    });
    expect(result?.pendingCharges).toEqual(["Energia"]);
    expect(result?.charges.map((line) => line.description)).toEqual(["Taxa"]);
    expect(result?.total).toBe(1350);
  });

  it("só taxas gerais ou do próprio bangalô", () => {
    const outra: SiteFee = {
      chaletId: "c-asahi",
      name: "Limpeza",
      kind: "cleaning",
      mode: "per_stay",
      amount: 100,
    };
    const result = estimateStay({
      chalet: sora,
      checkIn: "2026-12-05",
      checkOut: "2026-12-06",
      guests: 2,
      fees: [taxa, outra],
      packages: [],
    });
    expect(result?.total).toBe(800);
  });

  it("pacote com o mesmo número de noites aparece como alternativa", () => {
    const result = estimateStay({
      chalet: sora,
      checkIn: "2026-12-05",
      checkOut: "2026-12-08",
      guests: 2,
      fees: [],
      packages: [
        { name: "Fim de semana", nights: 2, total: 1000 },
        { name: "Feriado", nights: 3, total: 1500 },
      ],
    });
    expect(result?.matchingPackage).toEqual({ name: "Feriado", total: 1500 });
  });

  it("sem noites, sem estimativa", () => {
    expect(
      estimateStay({
        chalet: sora,
        checkIn: "2026-12-05",
        checkOut: "2026-12-05",
        guests: 2,
        fees: [],
        packages: [],
      }),
    ).toBeNull();
  });
});

describe("a partir de", () => {
  it("menor diária entre a base e as temporadas futuras", () => {
    const chalet: SiteChalet = {
      ...sora,
      seasons: [
        {
          id: "s1",
          chalet_id: "c-sora",
          label: "Baixa passada",
          start: "2026-05-01",
          end: "2026-06-01",
          nightly_rate: 300,
          min_nights: 1,
        },
        {
          id: "s2",
          chalet_id: "c-sora",
          label: "Baixa",
          start: "2027-05-01",
          end: "2027-06-01",
          nightly_rate: 450,
          min_nights: 1,
        },
      ],
    };
    expect(fromPrice(chalet, "2026-12-01")).toBe(450);
    expect(fromPrice(sora, "2026-12-01")).toBe(550);
  });
});
