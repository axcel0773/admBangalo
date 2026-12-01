import type { MetadataRoute } from "next";

import { siteOrigin } from "@/lib/site-env";

/**
 * Para buscadores só existe a página pública de reservas. O resto (inclusive a tela de login)
 * fica fora: além deste arquivo, as respostas do app levam X-Robots-Tag: noindex (next.config.ts).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/reservar$", disallow: ["/", "/reservar/"] }],
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
