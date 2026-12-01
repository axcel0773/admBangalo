import "server-only";

import { addDays, todayIso, type IsoDate } from "@/lib/dates";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { fetchBusyRanges, fetchPublicSite, publicPhotoUrl } from "../data/site.repository";
import type { BusyRange, SiteChalet, SiteData, SitePhoto } from "../domain/types";
import { publicSiteSchema } from "../schemas";

/** Quantos dias à frente o calendário mostra (12 meses + folga). */
const BUSY_WINDOW_DAYS = 400;

export interface PublicSite {
  site: SiteData;
  busy: BusyRange[];
  today: IsoDate;
}

/**
 * Dados da página pública. Fora da prévia usa o cliente anônimo (sem cookies).
 * Na prévia usa a sessão da dona, para o banco mostrar a página mesmo desligada.
 */
export async function getPublicSite({
  slug,
  preview,
}: {
  slug: string;
  preview: boolean;
}): Promise<PublicSite | null> {
  const db = preview ? await createSupabaseServerClient() : createSupabasePublicClient();
  const today = todayIso();
  const [raw, busyRows] = await Promise.all([
    fetchPublicSite(db, slug, preview),
    fetchBusyRanges(db, slug, today, addDays(today, BUSY_WINDOW_DAYS), preview),
  ]);
  if (raw === null) return null;

  const parsed = publicSiteSchema.safeParse(raw);
  if (!parsed.success) return null;
  const row = parsed.data;

  const photos: SitePhoto[] = row.photos.map(({ path, ...photo }) => ({
    ...photo,
    url: publicPhotoUrl(db, path),
  }));
  const hero = photos.find((photo) => photo.isHero) ?? null;
  const chalets: SiteChalet[] = row.chalets.map((chalet) => ({
    ...chalet,
    // Fotos do bloco do bangalô: as dele que não são capa nem galeria.
    photos: photos.filter(
      (photo) => photo.chaletId === chalet.id && !photo.isHero && !photo.inGallery,
    ),
  }));

  return {
    site: {
      businessName: row.businessName,
      whatsappPhone: row.whatsappPhone,
      addressLine: row.addressLine,
      mapsQuery: row.mapsQuery,
      chalets,
      hero,
      gallery: photos.filter((photo) => photo.inGallery),
      packages: row.packages,
      fees: row.fees,
    },
    busy: busyRows.map((range) => ({
      chaletId: range.chalet_id,
      startsOn: range.starts_on,
      endsOn: range.ends_on,
    })),
    today,
  };
}
