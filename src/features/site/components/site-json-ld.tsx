import type { SiteData } from "../domain/types";
import { jsonLdScript, lodgingJsonLd } from "../seo";

/** Dados estruturados (LodgingBusiness) para o Google. */
export function SiteJsonLd({ site, url }: { site: SiteData; url: string }) {
  return (
    <script
      type="application/ld+json"
      // O JSON é escapado (jsonLdScript) para um texto do banco não fechar a tag.
      dangerouslySetInnerHTML={{ __html: jsonLdScript(lodgingJsonLd(site, url)) }}
    />
  );
}
