import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createSiteRepository, type SiteSettingsRow } from "../data/site.repository";
import type { SiteAmenity, SiteFaq, SiteHouseRule } from "../domain/types";
import { parseAmenities, parseHouseRules } from "../schemas";

export async function siteRepository() {
  return createSiteRepository(await createSupabaseServerClient());
}

export interface OwnerSitePhoto {
  id: string;
  url: string;
  chaletId: string | null;
  caption: string | null;
  alt: string;
  position: number;
  isHero: boolean;
  inGallery: boolean;
  inInstagram: boolean;
}

export interface OwnerSiteFaq extends SiteFaq {
  id: string;
}

export interface OwnerSiteView {
  settings: SiteSettingsRow | null;
  photos: OwnerSitePhoto[];
  amenities: SiteAmenity[];
  houseRules: SiteHouseRule[];
  faqs: OwnerSiteFaq[];
  /** URL pública da foto da anfitriã, se já foi enviada. */
  hostPhotoUrl: string | null;
}

/** Tela Configurações › Página do site: configuração, listas e fotos da dona. */
export async function getOwnerSite(): Promise<OwnerSiteView> {
  const repo = await siteRepository();
  const [settings, rows, faqs] = await Promise.all([
    repo.getSettings(),
    repo.listPhotos(),
    repo.listFaqs(),
  ]);
  return {
    settings,
    amenities: parseAmenities(settings?.amenities ?? []),
    houseRules: parseHouseRules(settings?.house_rules ?? []),
    faqs: faqs.map((faq) => ({ id: faq.id, question: faq.question, answer: faq.answer })),
    hostPhotoUrl: settings?.host_photo_path ? repo.photoUrl(settings.host_photo_path) : null,
    photos: rows.map((row) => ({
      id: row.id,
      url: repo.photoUrl(row.path),
      chaletId: row.chalet_id,
      caption: row.caption,
      alt: row.alt,
      position: row.position,
      isHero: row.is_hero,
      inGallery: row.in_gallery,
      inInstagram: row.in_instagram,
    })),
  };
}
