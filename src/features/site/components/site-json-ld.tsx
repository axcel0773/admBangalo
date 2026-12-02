import type { SiteData } from "../domain/types";
import { faqJsonLd, jsonLdScript, lodgingJsonLd } from "../seo";

/** Dados estruturados (LodgingBusiness e FAQPage) para o Google. */
export function SiteJsonLd({ site, url }: { site: SiteData; url: string }) {
  const faq = faqJsonLd(site);

  return (
    <>
      <script
        type="application/ld+json"
        // O JSON é escapado (jsonLdScript) para um texto do banco não fechar a tag.
        dangerouslySetInnerHTML={{ __html: jsonLdScript(lodgingJsonLd(site, url)) }}
      />
      {faq ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScript(faq) }}
        />
      ) : null}
    </>
  );
}
