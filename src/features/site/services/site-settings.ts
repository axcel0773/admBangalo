import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createSiteRepository, type SiteSettingsRow } from "../data/site.repository";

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
}

export interface OwnerSiteView {
  settings: SiteSettingsRow | null;
  photos: OwnerSitePhoto[];
}

/** Tela Configurações › Página do site: configuração e fotos da dona. */
export async function getOwnerSite(): Promise<OwnerSiteView> {
  const repo = await siteRepository();
  const [settings, rows] = await Promise.all([repo.getSettings(), repo.listPhotos()]);
  return {
    settings,
    photos: rows.map((row) => ({
      id: row.id,
      url: repo.photoUrl(row.path),
      chaletId: row.chalet_id,
      caption: row.caption,
      alt: row.alt,
      position: row.position,
      isHero: row.is_hero,
      inGallery: row.in_gallery,
    })),
  };
}
