import type { MetadataRoute } from "next";

import { siteOrigin } from "@/lib/site-env";

/**
 * O app é privado: só a tela de login e a página pública de reservas aparecem em buscadores.
 * Calendário iCal, recibos e telas internas ficam fora (já exigem login ou token).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: ["/login", "/reservar"], disallow: ["/", "/reservar/previa"] },
    ],
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
