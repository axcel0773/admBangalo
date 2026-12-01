import { describe, expect, it } from "vitest";

import {
  bookingParamsSchema,
  normalizeWhatsapp,
  publicSiteSchema,
  siteSettingsFormSchema,
} from "./schemas";

const sora = {
  id: "aaaaaaaa-0000-0000-0000-000000000001",
  name: "Bangalô Sora",
  description: "Frente para o mar.",
  subtitle: null,
  highlights: ["Piscina"],
  max_guests: 6,
  base_guests: 6,
  base_nightly_rate: 550,
  check_in_time: "12:00:00",
  check_out_time: "10:00:00",
  seasons: [
    {
      id: "s1",
      label: "Réveillon",
      period: "[2026-12-29,2027-01-03)",
      nightly_rate: 700,
      min_nights: 3,
    },
    { id: "s2", label: "Quebrada", period: "vazio", nightly_rate: 1, min_nights: 1 },
  ],
};

describe("JSON da página pública", () => {
  it("converte para o formato da página", () => {
    const site = publicSiteSchema.parse({
      business_name: "Bangalôs da Cleide",
      whatsapp_phone: "5573999866477",
      address_line: "R. Villagge Azzurra",
      maps_query: "Bangalo Guaratiba da Cleide",
      chalets: [sora],
      photos: [
        {
          path: "u/1.jpg",
          chalet_id: null,
          caption: "Piscina",
          alt: "Piscina",
          is_hero: true,
          in_gallery: false,
        },
      ],
      packages: [],
      fees: [{ chalet_id: null, name: "Taxa", kind: "other", mode: "per_stay", amount: 250 }],
    });
    expect(site.businessName).toBe("Bangalôs da Cleide");
    expect(site.chalets[0]?.checkInTime).toBe("12:00");
    expect(site.chalets[0]?.seasons).toEqual([
      {
        id: "s1",
        chalet_id: sora.id,
        label: "Réveillon",
        start: "2026-12-29",
        end: "2027-01-03",
        nightly_rate: 700,
        min_nights: 3,
      },
    ]);
    expect(site.photos[0]).toMatchObject({ path: "u/1.jpg", isHero: true, chaletId: null });
    expect(site.fees[0]).toEqual({
      chaletId: null,
      name: "Taxa",
      kind: "other",
      mode: "per_stay",
      amount: 250,
    });
  });

  it("campo inválido não derruba a página: descarta o item ou usa o padrão", () => {
    const site = publicSiteSchema.parse({
      business_name: null,
      whatsapp_phone: "73999",
      chalets: [sora, { id: "x", name: "" }],
      photos: [{ path: "", alt: "" }],
      packages: "lixo",
      fees: [{ name: "Taxa", kind: "desconhecido", mode: "per_stay", amount: 1 }],
    });
    expect(site.businessName).toBe("");
    expect(site.whatsappPhone).toBeNull();
    expect(site.chalets).toHaveLength(1);
    expect(site.photos).toEqual([]);
    expect(site.packages).toEqual([]);
    expect(site.fees).toEqual([]);
  });
});

describe("parâmetros da URL", () => {
  it("ignora os inválidos", () => {
    expect(
      bookingParamsSchema.parse({
        bangalo: "x",
        entrada: "2026-12-05",
        saida: "amanhã",
        pessoas: "0",
      }),
    ).toEqual({ bangalo: undefined, entrada: "2026-12-05", saida: undefined, pessoas: undefined });
  });
});

describe("configuração da dona", () => {
  it("WhatsApp com máscara vira só dígitos com 55", () => {
    expect(normalizeWhatsapp("(73) 99986-6477")).toBe("5573999866477");
    expect(normalizeWhatsapp("+55 73 99986-6477")).toBe("5573999866477");
    expect(normalizeWhatsapp("")).toBeNull();
    expect(normalizeWhatsapp("7399")).toBeUndefined();
  });

  it("recusa WhatsApp incompleto", () => {
    const result = siteSettingsFormSchema.safeParse({ whatsapp_phone: "73999" });
    expect(result.success).toBe(false);
    const ok = siteSettingsFormSchema.parse({
      enabled: "on",
      whatsapp_phone: "(73) 99986-6477",
      address_line: "",
    });
    expect(ok).toEqual({
      enabled: true,
      whatsapp_phone: "5573999866477",
      address_line: null,
      maps_query: null,
    });
  });
});
