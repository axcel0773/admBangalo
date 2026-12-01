import { z } from "zod";

import { parseDateRange, type SeasonRate } from "@/features/reservations/domain";
import { checkbox, optionalText, requiredText } from "@/lib/validation";

import type { SiteChalet, SiteFee, SitePackage } from "./domain/types";

// ---------------------------------------------------------------------------
// JSON da função public_site → dados da página.
// Um campo inválido NÃO pode derrubar a página: opcionais caem para o padrão
// e itens inválidos de uma lista (bangalô, foto, temporada, taxa) são descartados.
// ---------------------------------------------------------------------------

/** Lista tolerante: guarda só os itens que passam no schema. */
function listOf<T extends z.ZodType>(schema: T) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((items) =>
      items.flatMap((item) => {
        const parsed = schema.safeParse(item);
        return parsed.success ? [parsed.data as z.output<T>] : [];
      }),
    );
}

const nullableText = z
  .string()
  .trim()
  .min(1)
  .nullable()
  .optional()
  .catch(null)
  .transform((v) => v ?? null);
const amount = z.number().finite().nonnegative();
const WHATSAPP = /^55\d{10,11}$/;

const seasonSchema = z
  .object({
    id: z.string(),
    label: z.string(),
    period: z.string(),
    nightly_rate: amount,
    min_nights: z.number().int().positive().catch(1),
  })
  .transform((row) => ({ ...row, range: parseDateRange(row.period) }))
  .refine((row) => row.range !== null);

const chaletSchema = z
  .object({
    id: z.string(),
    name: z.string().trim().min(1),
    description: nullableText,
    subtitle: nullableText,
    highlights: z.array(z.string().trim().min(1)).catch([]),
    max_guests: z.number().int().positive(),
    base_guests: z.number().int().positive(),
    base_nightly_rate: amount,
    check_in_time: z.string().catch("12:00"),
    check_out_time: z.string().catch("10:00"),
    seasons: listOf(seasonSchema),
  })
  .transform((row): Omit<SiteChalet, "photos"> => ({
    id: row.id,
    name: row.name,
    description: row.description,
    subtitle: row.subtitle,
    highlights: row.highlights,
    maxGuests: row.max_guests,
    baseGuests: Math.min(row.base_guests, row.max_guests),
    baseNightlyRate: row.base_nightly_rate,
    checkInTime: row.check_in_time.slice(0, 5),
    checkOutTime: row.check_out_time.slice(0, 5),
    seasons: row.seasons.map((season): SeasonRate => ({
      id: season.id,
      chalet_id: row.id,
      label: season.label,
      start: season.range!.start,
      end: season.range!.end,
      nightly_rate: season.nightly_rate,
      min_nights: season.min_nights,
    })),
  }));

const photoSchema = z
  .object({
    path: z.string().min(1),
    chalet_id: z.string().nullable().catch(null),
    caption: nullableText,
    alt: z.string().trim().min(1),
    is_hero: z.boolean().catch(false),
    in_gallery: z.boolean().catch(false),
  })
  .transform((row) => ({
    path: row.path,
    chaletId: row.chalet_id,
    caption: row.caption,
    alt: row.alt,
    isHero: row.is_hero,
    inGallery: row.in_gallery,
  }));

const packageSchema = z.object({
  name: z.string().trim().min(1),
  nights: z.number().int().positive(),
  total: amount,
}) satisfies z.ZodType<SitePackage>;

const feeSchema = z
  .object({
    chalet_id: z.string().nullable().catch(null),
    name: z.string().trim().min(1),
    kind: z.enum(["energy", "cleaning", "extra_guest", "pet", "other", "item"]),
    mode: z.enum(["per_stay", "per_night", "per_guest", "per_guest_night", "metered"]),
    amount,
  })
  .transform((row): SiteFee => ({
    chaletId: row.chalet_id,
    name: row.name,
    kind: row.kind,
    mode: row.mode,
    amount: row.amount,
  }));

export const publicSiteSchema = z
  .object({
    business_name: z.string().trim().catch(""),
    whatsapp_phone: z.string().regex(WHATSAPP).nullable().catch(null),
    address_line: nullableText,
    maps_query: nullableText,
    chalets: listOf(chaletSchema),
    photos: listOf(photoSchema),
    packages: listOf(packageSchema),
    fees: listOf(feeSchema),
  })
  .transform((row) => ({
    businessName: row.business_name,
    whatsappPhone: row.whatsapp_phone,
    addressLine: row.address_line,
    mapsQuery: row.maps_query,
    chalets: row.chalets,
    photos: row.photos,
    packages: row.packages,
    fees: row.fees,
  }));

export type PublicSiteRow = z.output<typeof publicSiteSchema>;
export type PublicSitePhotoRow = PublicSiteRow["photos"][number];

// ---------------------------------------------------------------------------
// Estado da URL da página: ?bangalo=<id>&entrada=YYYY-MM-DD&saida=YYYY-MM-DD&pessoas=N
// Parâmetro inválido é ignorado (vira undefined), nunca derruba a página.
// ---------------------------------------------------------------------------

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const bookingParamsSchema = z.object({
  bangalo: z.string().uuid().optional().catch(undefined),
  entrada: isoDay.optional().catch(undefined),
  saida: isoDay.optional().catch(undefined),
  pessoas: z.coerce.number().int().min(1).max(60).optional().catch(undefined),
});

export type BookingParams = z.output<typeof bookingParamsSchema>;

// ---------------------------------------------------------------------------
// Formulários da dona (Configurações › Página do site).
// ---------------------------------------------------------------------------

/** "(73) 99986-6477" → "5573999866477". Vazio → null. */
export function normalizeWhatsapp(value: string): string | null | undefined {
  const digits = value.replace(/\D/g, "");
  if (!digits) return null;
  if (/^\d{10,11}$/.test(digits)) return `55${digits}`;
  if (WHATSAPP.test(digits)) return digits;
  return undefined;
}

export const siteSettingsFormSchema = z.object({
  enabled: checkbox,
  whatsapp_phone: z
    .string()
    .optional()
    .transform((value, ctx) => {
      const normalized = normalizeWhatsapp(value ?? "");
      if (normalized === undefined) {
        ctx.addIssue({ code: "custom", message: "WhatsApp com DDD, ex.: (73) 99986-6477" });
        return z.NEVER;
      }
      return normalized;
    }),
  address_line: optionalText(160),
  maps_query: optionalText(120),
});

export type SiteSettingsInput = z.output<typeof siteSettingsFormSchema>;

export const sitePhotoFormSchema = z.object({
  caption: optionalText(40),
  alt: requiredText("Descrição da foto", 160).refine((value) => value.length >= 3, {
    message: "Descreva a foto com pelo menos 3 letras",
  }),
  chalet_id: z
    .string()
    .optional()
    .transform((value) => (value ? value : null))
    .refine((value) => value === null || z.string().uuid().safeParse(value).success, {
      message: "Bangalô inválido",
    }),
  in_gallery: checkbox,
});

export type SitePhotoInput = z.output<typeof sitePhotoFormSchema>;

export const SITE_HIGHLIGHTS_MAX = 6;
export const SITE_HIGHLIGHT_MAX_LENGTH = 30;

/** Campos "No site" do formulário do bangalô. */
export const chaletSiteFieldsSchema = z.object({
  show_on_site: checkbox,
  site_subtitle: optionalText(80),
  site_highlights: z
    .array(z.string().trim())
    .transform((items) => items.filter(Boolean))
    .pipe(
      z
        .array(
          z
            .string()
            .max(
              SITE_HIGHLIGHT_MAX_LENGTH,
              `Cada destaque tem no máximo ${SITE_HIGHLIGHT_MAX_LENGTH} letras`,
            ),
        )
        .max(SITE_HIGHLIGHTS_MAX, `No máximo ${SITE_HIGHLIGHTS_MAX} destaques`),
    ),
});

export type ChaletSiteFieldsInput = z.output<typeof chaletSiteFieldsSchema>;
