import type { MetadataRoute } from "next";

import { siteOrigin } from "@/lib/site-env";

/** Só a página pública entra no mapa do site; o resto do app é privado. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${siteOrigin()}/reservar`, changeFrequency: "daily", priority: 1 }];
}
