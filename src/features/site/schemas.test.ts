import { describe, expect, it } from "vitest";

import {
  amenitiesFormSchema,
  bookingParamsSchema,
  faqFormSchema,
  hostFormSchema,
  houseRulesFormSchema,
  normalizeWhatsapp,
  publicSiteSchema,
  siteExtrasFormSchema,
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

describe("seções novas no JSON da página", () => {
  const instagram = "https://www.instagram.com/bangaloguaratibadacleide/";

  it("converte comodidades, regras, perguntas, anfitriã e Instagram", () => {
    const site = publicSiteSchema.parse({
      min_nights: 2,
      energy_note: "a combinar",
      instagram_url: instagram,
      host_name: "Cleide",
      host_story: "Primeiro.\n\nSegundo.",
      host_quote: null,
      host_photo_path: "u/cleide.jpg",
      amenities: [{ icon: "wifi", title: "Wi-Fi", text: "Rápido" }],
      house_rules: [{ label: "Pets", text: "Pequeno porte" }],
      faqs: [{ question: "Tem Wi-Fi?", answer: "Sim." }],
      photos: [{ path: "u/1.jpg", alt: "Piscina", in_instagram: true }],
    });
    expect(site).toMatchObject({
      minNights: 2,
      energyNote: "a combinar",
      instagramUrl: instagram,
      hostName: "Cleide",
      hostQuote: null,
      hostPhotoPath: "u/cleide.jpg",
    });
    expect(site.amenities).toEqual([{ icon: "wifi", title: "Wi-Fi", text: "Rápido" }]);
    expect(site.houseRules).toEqual([{ label: "Pets", text: "Pequeno porte" }]);
    expect(site.faqs).toEqual([{ question: "Tem Wi-Fi?", answer: "Sim." }]);
    expect(site.photos[0]).toMatchObject({ inInstagram: true });
  });

  it("descarta itens inválidos e usa os padrões, sem derrubar a página", () => {
    const site = publicSiteSchema.parse({
      min_nights: 0,
      instagram_url: "https://evil.com/x",
      amenities: [{ icon: "foguete", title: "Item" }, { icon: "wifi", title: "" }, "lixo"],
      house_rules: [{ label: "", text: "x" }],
      faqs: [
        { question: "", answer: "x" },
        { question: "P?", answer: "R." },
      ],
    });
    expect(site.minNights).toBe(2);
    expect(site.instagramUrl).toBeNull();
    // Ícone desconhecido cai em "outro"; item sem título some.
    expect(site.amenities).toEqual([{ icon: "outro", title: "Item", text: "" }]);
    expect(site.houseRules).toEqual([]);
    expect(site.faqs).toEqual([{ question: "P?", answer: "R." }]);
  });

  it("mostra no máximo 13 perguntas", () => {
    const faqs = Array.from({ length: 15 }, (_, index) => ({
      question: `Pergunta ${index + 1}?`,
      answer: "Resposta.",
    }));
    expect(publicSiteSchema.parse({ faqs }).faqs).toHaveLength(13);
  });
});

describe("formulários das seções novas", () => {
  it("@usuario vira a URL do perfil e vazio vira null", () => {
    const ok = siteExtrasFormSchema.parse({
      min_nights: "2",
      energy_note: "a combinar",
      instagram_url: "@bangaloguaratibadacleide",
    });
    expect(ok).toEqual({
      min_nights: 2,
      energy_note: "a combinar",
      instagram_url: "https://www.instagram.com/bangaloguaratibadacleide/",
    });
    expect(siteExtrasFormSchema.parse({ min_nights: "3", instagram_url: "" })).toMatchObject({
      energy_note: null,
      instagram_url: null,
    });
  });

  it("recusa estadia mínima fora de 1 a 30 e Instagram de outro site", () => {
    expect(siteExtrasFormSchema.safeParse({ min_nights: "0" }).success).toBe(false);
    expect(siteExtrasFormSchema.safeParse({ min_nights: "31" }).success).toBe(false);
    expect(
      siteExtrasFormSchema.safeParse({ min_nights: "2", instagram_url: "https://evil.com/x" })
        .success,
    ).toBe(false);
  });

  it("comodidades: até 12, título de 2 a 40 e ícone da lista", () => {
    const item = { icon: "wifi", title: "Wi-Fi", text: "" };
    const ok = amenitiesFormSchema.parse({ items: JSON.stringify([item]) });
    expect(ok.items).toEqual([item]);

    const many = JSON.stringify(Array.from({ length: 13 }, () => item));
    expect(amenitiesFormSchema.safeParse({ items: many }).success).toBe(false);
    expect(
      amenitiesFormSchema.safeParse({ items: JSON.stringify([{ ...item, icon: "foguete" }]) })
        .success,
    ).toBe(false);
    expect(
      amenitiesFormSchema.safeParse({ items: JSON.stringify([{ ...item, title: "A" }]) }).success,
    ).toBe(false);
    expect(amenitiesFormSchema.safeParse({ items: "{quebrado" }).success).toBe(false);
  });

  it("regras da casa: até 10", () => {
    const rule = { label: "Pets", text: "Pequeno porte" };
    expect(houseRulesFormSchema.safeParse({ items: JSON.stringify([rule]) }).success).toBe(true);
    const many = JSON.stringify(Array.from({ length: 11 }, () => rule));
    expect(houseRulesFormSchema.safeParse({ items: many }).success).toBe(false);
  });

  it("pergunta e anfitriã", () => {
    expect(faqFormSchema.safeParse({ question: "Oi", answer: "x" }).success).toBe(false);
    expect(faqFormSchema.safeParse({ question: "Tem Wi-Fi?", answer: "Sim." }).success).toBe(true);

    expect(hostFormSchema.safeParse({ host_name: "", host_story: "Minha história" }).success).toBe(
      false,
    );
    expect(hostFormSchema.parse({ host_name: "Cleide", host_story: "x", host_quote: "" })).toEqual({
      host_name: "Cleide",
      host_story: "x",
      host_quote: null,
    });
    // Quebra de linha do textarea (CRLF) vira LF.
    expect(
      hostFormSchema.parse({ host_name: "Cleide", host_story: "um\r\n\r\ndois" }).host_story,
    ).toBe("um\n\ndois");
  });
});
