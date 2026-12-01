import { describe, expect, it } from "vitest";

import { chaletSchema } from "./schemas";

const base = {
  name: "Bangalô 1",
  base_nightly_rate: "300,00",
  check_in_time: "14:00",
  check_out_time: "12:00",
  color: "#4A6B3A",
};

describe("chaletSchema", () => {
  it("aceita até 6 pessoas e inclui todas na diária", () => {
    const parsed = chaletSchema.safeParse({ ...base, max_guests: "6" });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.base_guests).toBe(6);
  });

  it("recusa mais de 6 pessoas (regra do condomínio)", () => {
    expect(chaletSchema.safeParse({ ...base, max_guests: "7" }).success).toBe(false);
  });
});

describe("campos da página pública", () => {
  it("destaques chegam um por linha; vazios e repetidos somem", () => {
    const parsed = chaletSchema.parse({
      ...base,
      max_guests: "6",
      show_on_site: "on",
      site_subtitle: "  Frente para o mar ",
      site_highlights: "Até 6 pessoas\n\n Ar-condicionado \nAté 6 pessoas",
    });
    expect(parsed.show_on_site).toBe(true);
    expect(parsed.site_subtitle).toBe("Frente para o mar");
    expect(parsed.site_highlights).toEqual(["Até 6 pessoas", "Ar-condicionado"]);
  });

  it("sem os campos: fora do site e sem destaques", () => {
    const parsed = chaletSchema.parse({ ...base, max_guests: "6" });
    expect(parsed.show_on_site).toBe(false);
    expect(parsed.site_subtitle).toBeNull();
    expect(parsed.site_highlights).toEqual([]);
  });

  it("recusa mais de 6 destaques ou destaque longo", () => {
    const seven = Array.from({ length: 7 }, (_, i) => `Item ${i}`).join("\n");
    expect(
      chaletSchema.safeParse({ ...base, max_guests: "6", site_highlights: seven }).success,
    ).toBe(false);
    expect(
      chaletSchema.safeParse({ ...base, max_guests: "6", site_highlights: "x".repeat(31) }).success,
    ).toBe(false);
  });
});
