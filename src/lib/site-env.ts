import "server-only";

import { z } from "zod";

/**
 * Qual página pública o /reservar mostra (site_settings.slug). Só no servidor, sem NEXT_PUBLIC_.
 * Produção: SITE_SLUG=bangalos-da-cleide. Sem a variável, /reservar responde 404.
 */
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const siteEnvSchema = z.object({
  SITE_SLUG: z
    .string()
    .trim()
    .regex(SLUG, "SITE_SLUG: só letras minúsculas, números e hífen")
    .optional()
    .catch(undefined),
});

export function siteSlug(): string | null {
  return siteEnvSchema.parse({ SITE_SLUG: process.env.SITE_SLUG }).SITE_SLUG ?? null;
}
