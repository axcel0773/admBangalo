import { describe, expect, it } from "vitest";

import type { SiteData } from "./domain/types";
import { faqJsonLd, jsonLdScript, lodgingJsonLd } from "./seo";

const site: SiteData = {
  businessName: "Bangalôs da Cleide",
  whatsappPhone: "5573999866477",
  addressLine: "R. Villagge Azzurra, Guaratiba – Prado, BA",
  mapsQuery: null,
  minNights: 2,
  energyNote: null,
  instagramUrl: "https://www.instagram.com/bangaloguaratibadacleide/",
  host: null,
  amenities: [],
  houseRules: [],
  faqs: [{ question: "Tem Wi-Fi?", answer: "Sim, em todos os bangalôs." }],
  chalets: [],
  photos: [],
  hero: null,
  gallery: [],
  instagramPhotos: [],
  packages: [],
  fees: [],
};

describe("dados estruturados", () => {
  it("o LodgingBusiness leva o Instagram em sameAs e nunca o telefone", () => {
    const json = lodgingJsonLd(site, "https://exemplo.com/reservar");
    expect(json.sameAs).toEqual(["https://www.instagram.com/bangaloguaratibadacleide/"]);
    expect(JSON.stringify(json)).not.toContain("5573999866477");
    expect(
      lodgingJsonLd({ ...site, instagramUrl: null }, "https://exemplo.com").sameAs,
    ).toBeUndefined();
  });

  it("FAQPage com as perguntas; sem perguntas, nada", () => {
    expect(faqJsonLd(site)).toEqual({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Tem Wi-Fi?",
          acceptedAnswer: { "@type": "Answer", text: "Sim, em todos os bangalôs." },
        },
      ],
    });
    expect(faqJsonLd({ ...site, faqs: [] })).toBeNull();
  });

  it("escapa '<' para o texto do banco não fechar a tag", () => {
    expect(jsonLdScript({ text: "</script>" })).not.toContain("<");
  });
});
