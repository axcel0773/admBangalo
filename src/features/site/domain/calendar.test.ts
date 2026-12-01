import { describe, expect, it } from "vitest";

import { monthGrid, monthsAhead, monthTitle } from "./calendar";

describe("grade do mês", () => {
  it("dezembro/2026 começa numa terça: 2 casas vazias", () => {
    const weeks = monthGrid("2026-12-01");
    expect(weeks[0]).toEqual([
      null,
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  it("janeiro/2027 começa numa sexta: 5 casas vazias", () => {
    const first = monthGrid("2027-01-15")[0]!;
    expect(first.slice(0, 5)).toEqual([null, null, null, null, null]);
    expect(first[5]).toBe("2027-01-01");
  });
});

describe("meses", () => {
  it("título com a primeira letra maiúscula", () => {
    expect(monthTitle("2026-12-10")).toBe("Dezembro 2026");
    expect(monthTitle("2027-03-01")).toBe("Março 2027");
  });

  it("12 meses a partir do atual, virando o ano", () => {
    const months = monthsAhead("2026-12-20");
    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2026-12-01");
    expect(months[1]).toBe("2027-01-01");
    expect(months[11]).toBe("2027-11-01");
  });
});
