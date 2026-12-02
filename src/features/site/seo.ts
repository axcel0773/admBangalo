import type { Metadata } from "next";

import type { SiteData } from "./domain/types";
import { priceRange } from "./domain/labels";
import { instagramHandle } from "./domain/instagram";

/** Textos de busca e compartilhamento da página pública. */
export const SITE_TITLE_SUFFIX = "bangalôs de praia em Guaratiba, Prado (BA)";
export const SITE_DESCRIPTION =
  "Bangalôs para até 6 pessoas em Guaratiba, Prado – BA, com ar-condicionado, mezanino e cozinha. Veja as datas livres e peça seu orçamento pelo WhatsApp.";

export function siteTitle(businessName: string): string {
  return businessName
    ? `${businessName} — ${SITE_TITLE_SUFFIX}`
    : `Bangalôs — ${SITE_TITLE_SUFFIX}`;
}

/**
 * JSON-LD LodgingBusiness para o Google. Sem telefone: o dono não quer o número exposto.
 * O endereço de rua vem do cadastro; cidade, estado e CEP são os do negócio (Guaratiba, Prado – BA).
 */
export function lodgingJsonLd(site: SiteData, url: string): Record<string, unknown> {
  const prices = site.chalets.map((chalet) => chalet.baseNightlyRate);
  return {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: site.businessName,
    url,
    ...(site.hero ? { image: site.hero.url } : {}),
    address: {
      "@type": "PostalAddress",
      ...(site.addressLine ? { streetAddress: site.addressLine.split(",")[0]?.trim() } : {}),
      addressLocality: "Prado",
      addressRegion: "BA",
      postalCode: "45980-000",
      addressCountry: "BR",
    },
    ...(priceRange(prices) ? { priceRange: priceRange(prices) } : {}),
    ...(instagramHandle(site.instagramUrl) ? { sameAs: [site.instagramUrl] } : {}),
  };
}

/** JSON-LD FAQPage: as perguntas frequentes que aparecem na página. Null quando não há nenhuma. */
export function faqJsonLd(site: SiteData): Record<string, unknown> | null {
  if (site.faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: site.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

/** JSON dentro de <script>: escapa "<" para um texto do banco nunca fechar a tag. */
export function jsonLdScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** Metadados de busca e da prévia ao colar o link no WhatsApp (foto da capa e título). */
export function publicSiteMetadata(site: SiteData, url: string): Metadata {
  const title = siteTitle(site.businessName);
  return {
    title: { absolute: title },
    description: SITE_DESCRIPTION,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url,
      title,
      description: SITE_DESCRIPTION,
      siteName: site.businessName || undefined,
      ...(site.hero ? { images: [{ url: site.hero.url, alt: site.hero.alt }] } : {}),
    },
  };
}
