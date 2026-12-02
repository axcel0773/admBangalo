import { describe, expect, it } from "vitest";

import { busyNights, canStay, dayState, isDayClickable, nextSelection } from "./availability";
import type { BusyRange } from "./types";

const SORA = "c-sora";
const TODAY = "2026-12-01";

// Reserva de 05 a 08/12 (3 noites) e bloqueio colado de 08 a 10/12; outro bangalô no dia 15.
const ranges: BusyRange[] = [
  { chaletId: SORA, startsOn: "2026-12-05", endsOn: "2026-12-08" },
  { chaletId: SORA, startsOn: "2026-12-08", endsOn: "2026-12-10" },
  { chaletId: "c-asahi", startsOn: "2026-12-15", endsOn: "2026-12-16" },
];
const busy = busyNights(ranges, SORA);

describe("noites ocupadas", () => {
  it("conta cada noite de startsOn até endsOn − 1, sem a saída", () => {
    const single = busyNights([ranges[0]!], SORA);
    expect([...single]).toEqual(["2026-12-05", "2026-12-06", "2026-12-07"]);
    expect(single.has("2026-12-08")).toBe(false);
  });

  it("junta intervalos colados e ignora outros bangalôs", () => {
    expect([...busy]).toEqual([
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
    ]);
    expect(busy.has("2026-12-15")).toBe(false);
  });
});

describe("pode ficar", () => {
  it("a saída pode ser o dia de entrada de outra reserva", () => {
    expect(canStay("2026-12-02", "2026-12-05", busy)).toBe(true);
  });

  it("não atravessa uma noite ocupada", () => {
    expect(canStay("2026-12-02", "2026-12-06", busy)).toBe(false);
    expect(canStay("2026-12-04", "2026-12-12", busy)).toBe(false);
  });

  it("saída precisa ser depois da entrada", () => {
    expect(canStay("2026-12-02", "2026-12-02", busy)).toBe(false);
  });
});

describe("clique no calendário", () => {
  const empty = { checkIn: null, checkOut: null };

  it("dia passado não faz nada", () => {
    expect(nextSelection(empty, "2026-11-30", busy, TODAY).selection).toEqual(empty);
  });

  it("sem entrada: dia livre vira a entrada; dia ocupado não faz nada", () => {
    expect(nextSelection(empty, "2026-12-02", busy, TODAY).selection).toEqual({
      checkIn: "2026-12-02",
      checkOut: null,
    });
    expect(nextSelection(empty, "2026-12-06", busy, TODAY).selection).toEqual(empty);
  });

  it("com entrada: dia depois vira a saída quando dá para ficar", () => {
    const state = { checkIn: "2026-12-02", checkOut: null };
    expect(nextSelection(state, "2026-12-04", busy, TODAY).selection).toEqual({
      checkIn: "2026-12-02",
      checkOut: "2026-12-04",
    });
  });

  it("checkout-only: dia ocupado aceito como saída quando a noite anterior está livre", () => {
    const state = { checkIn: "2026-12-02", checkOut: null };
    expect(dayState("2026-12-05", busy, state, TODAY)).toBe("checkout-only");
    expect(nextSelection(state, "2026-12-05", busy, TODAY).selection).toEqual({
      checkIn: "2026-12-02",
      checkOut: "2026-12-05",
    });
  });

  it("atravessar um dia ocupado vira nova entrada (quando livre)", () => {
    const state = { checkIn: "2026-12-02", checkOut: null };
    expect(nextSelection(state, "2026-12-12", busy, TODAY).selection).toEqual({
      checkIn: "2026-12-12",
      checkOut: null,
    });
    // ocupado e sem como ser saída: nada muda
    expect(nextSelection(state, "2026-12-07", busy, TODAY).selection).toEqual(state);
  });

  it("clique igual ou antes da entrada vira nova entrada", () => {
    const state = { checkIn: "2026-12-03", checkOut: null };
    expect(nextSelection(state, "2026-12-03", busy, TODAY).selection).toEqual({
      checkIn: "2026-12-03",
      checkOut: null,
    });
    expect(nextSelection(state, "2026-12-02", busy, TODAY).selection).toEqual({
      checkIn: "2026-12-02",
      checkOut: null,
    });
  });

  it("saída com menos noites que o mínimo: mantém a entrada e avisa", () => {
    const state = { checkIn: "2026-12-02", checkOut: null };
    expect(nextSelection(state, "2026-12-03", busy, TODAY, 2)).toEqual({
      selection: state,
      warning: "min-nights",
    });
    expect(nextSelection(state, "2026-12-04", busy, TODAY, 2)).toEqual({
      selection: { checkIn: "2026-12-02", checkOut: "2026-12-04" },
      warning: null,
    });
  });

  it("com o intervalo completo, o clique recomeça", () => {
    const state = { checkIn: "2026-12-02", checkOut: "2026-12-04" };
    expect(nextSelection(state, "2026-12-11", busy, TODAY).selection).toEqual({
      checkIn: "2026-12-11",
      checkOut: null,
    });
  });
});

describe("estado do dia", () => {
  const stay = { checkIn: "2026-12-11", checkOut: "2026-12-14" };

  it("passado, ocupado e livre", () => {
    expect(dayState("2026-11-30", busy, stay, TODAY)).toBe("past");
    expect(dayState("2026-12-06", busy, stay, TODAY)).toBe("busy");
    expect(dayState("2026-12-20", busy, stay, TODAY)).toBe("free");
  });

  it("estadia escolhida", () => {
    expect(dayState("2026-12-11", busy, stay, TODAY)).toBe("selected-start");
    expect(dayState("2026-12-12", busy, stay, TODAY)).toBe("selected-middle");
    expect(dayState("2026-12-14", busy, stay, TODAY)).toBe("selected-end");
  });

  it("só passado e ocupado ficam desabilitados", () => {
    expect(isDayClickable("past")).toBe(false);
    expect(isDayClickable("busy")).toBe(false);
    expect(isDayClickable("checkout-only")).toBe(true);
    expect(isDayClickable("free")).toBe(true);
  });
});
