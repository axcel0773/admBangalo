import { z } from "zod";

import { parseDateRange, type SeasonRate } from "@/features/reservations/domain";
import { checkbox, integer, optionalText, requiredText } from "@/lib/validation";

import { AMENITY_ICON_KEYS, isAmenityIconKey } from "./domain/amenity-icons";
import { isInstagramUrl, normalizeInstagram } from "./domain/instagram";
import type { SiteChalet, SiteFee, SitePackage } from "./domain/types";

/** Limites da página: o que passa disso não aparece (a tela da dona avisa). */
export const MAX_INSTAGRAM_PHOTOS = 6;
export const MAX_FAQS = 13;
export const MAX_AMENITIES = 12;
export const MAX_HOUSE_RULES = 10;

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
    in_instagram: z.boolean().catch(false),
  })
  .transform((row) => ({
    path: row.path,
    chaletId: row.chalet_id,
    caption: row.caption,
    alt: row.alt,
    isHero: row.is_hero,
    inGallery: row.in_gallery,
    inInstagram: row.in_instagram,
  }));

const amenitySchema = z
  .object({
    // Ícone desconhecido (de uma versão futura) cai em "outro", sem derrubar a comodidade.
    icon: z
      .string()
      .catch("outro")
      .transform((key) => (isAmenityIconKey(key) ? key : "outro")),
    title: z.string().trim().min(1),
    text: z.string().trim().catch(""),
  })
  .transform((row) => ({ icon: row.icon, title: row.title, text: row.text }));

const houseRuleSchema = z.object({
  label: z.string().trim().min(1),
  text: z.string().trim().min(1),
});

const faqSchema = z.object({
  question: z.string().trim().min(1),
  answer: z.string().trim().min(1),
});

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
    min_nights: z.number().int().min(1).max(30).catch(2),
    energy_note: nullableText,
    instagram_url: z
      .string()
      .refine(isInstagramUrl)
      .nullable()
      .optional()
      .catch(null)
      .transform((value) => value ?? null),
    host_name: nullableText,
    host_story: nullableText,
    host_quote: nullableText,
    host_photo_path: nullableText,
    amenities: listOf(amenitySchema),
    house_rules: listOf(houseRuleSchema),
    chalets: listOf(chaletSchema),
    photos: listOf(photoSchema),
    packages: listOf(packageSchema),
    fees: listOf(feeSchema),
    faqs: listOf(faqSchema),
  })
  .transform((row) => ({
    businessName: row.business_name,
    whatsappPhone: row.whatsapp_phone,
    addressLine: row.address_line,
    mapsQuery: row.maps_query,
    minNights: row.min_nights,
    energyNote: row.energy_note,
    instagramUrl: row.instagram_url,
    hostName: row.host_name,
    hostStory: row.host_story,
    hostQuote: row.host_quote,
    hostPhotoPath: row.host_photo_path,
    amenities: row.amenities.slice(0, MAX_AMENITIES),
    houseRules: row.house_rules.slice(0, MAX_HOUSE_RULES),
    chalets: row.chalets,
    photos: row.photos,
    packages: row.packages,
    fees: row.fees,
    // As excedentes são ignoradas: a página mostra no máximo 13 perguntas.
    faqs: row.faqs.slice(0, MAX_FAQS),
  }));

/** Lê o JSON de comodidades guardado em site_settings (tela da dona), descartando o inválido. */
export function parseAmenities(value: unknown) {
  return listOf(amenitySchema).parse(value);
}

/** Idem, para as regras da casa. */
export function parseHouseRules(value: unknown) {
  return listOf(houseRuleSchema).parse(value);
}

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
  in_instagram: checkbox,
});

export type SitePhotoInput = z.output<typeof sitePhotoFormSchema>;

// ---------------------------------------------------------------------------
// Formulários das seções novas (comodidades, regras, perguntas, anfitriã, extras).
// As listas (comodidades e regras) viajam como JSON num campo escondido do formulário.
// ---------------------------------------------------------------------------

/** Texto JSON do formulário → lista validada. JSON quebrado vira um erro de campo. */
function jsonList<T extends z.ZodType>(schema: T) {
  return z
    .string()
    .transform((text, ctx) => {
      try {
        return JSON.parse(text) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "Lista inválida. Recarregue a página." });
        return z.NEVER;
      }
    })
    .pipe(schema);
}

const amenityFormItem = z.object({
  icon: z.enum(AMENITY_ICON_KEYS, { error: "Escolha um ícone" }),
  title: requiredText("Título", 40).refine((value) => value.length >= 2, {
    message: "O título precisa de pelo menos 2 letras",
  }),
  text: z.string().trim().max(120, "No máximo 120 caracteres").default(""),
});

export const amenitiesFormSchema = z.object({
  items: jsonList(
    z.array(amenityFormItem).max(MAX_AMENITIES, `No máximo ${MAX_AMENITIES} comodidades`),
  ),
});

const houseRuleFormItem = z.object({
  label: requiredText("Rótulo", 40),
  text: requiredText("Texto", 200),
});

export const houseRulesFormSchema = z.object({
  items: jsonList(
    z.array(houseRuleFormItem).max(MAX_HOUSE_RULES, `No máximo ${MAX_HOUSE_RULES} regras`),
  ),
});

export const faqFormSchema = z.object({
  question: requiredText("Pergunta", 120).refine((value) => value.length >= 3, {
    message: "A pergunta precisa de pelo menos 3 letras",
  }),
  answer: requiredText("Resposta", 600),
});

export type FaqInput = z.output<typeof faqFormSchema>;

export const hostFormSchema = z
  .object({
    host_name: optionalText(40),
    // O navegador manda a quebra de linha do textarea como CRLF; o banco guarda só LF.
    host_story: optionalText(1500).transform((value) => value?.replace(/\r\n?/g, "\n") ?? null),
    host_quote: optionalText(240),
  })
  .refine((value) => !value.host_story || value.host_name, {
    path: ["host_name"],
    message: "Informe o nome para mostrar a história",
  });

export type HostInput = z.output<typeof hostFormSchema>;

export const siteExtrasFormSchema = z.object({
  min_nights: integer("Estadia mínima", 1, 30),
  energy_note: optionalText(40),
  instagram_url: z
    .string()
    .optional()
    .transform((value, ctx) => {
      const normalized = normalizeInstagram(value ?? "");
      if (normalized === undefined) {
        ctx.addIssue({ code: "custom", message: "Use o link do perfil ou @usuario" });
        return z.NEVER;
      }
      return normalized;
    }),
});

export type SiteExtrasInput = z.output<typeof siteExtrasFormSchema>;
