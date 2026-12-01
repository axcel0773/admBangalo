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

/**
 * Endereço público do app para links canônicos, sitemap e prévias de compartilhamento.
 * NEXT_PUBLIC_SITE_URL quando configurada (fora do localhost); senão o domínio de produção
 * que a Vercel informa (VERCEL_PROJECT_PRODUCTION_URL, ex.: admbangalo.vercel.app).
 */
export function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  if (configured && !/\/\/(localhost|127\.0\.0\.1)/.test(configured))
    return configured.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return (configured || "http://localhost:3000").replace(/\/$/, "");
}
