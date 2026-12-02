import type { SiteChalet, SitePhoto } from "./types";

/**
 * Fotos da galeria em tela cheia de um bangalô: primeiro as dele, na ordem em que a dona
 * as arrumou, depois as da área comum (piscina, jardim, praia), com a capa por último.
 * `allPhotos` já vem na ordem de `position`. Nenhuma foto se repete.
 */
export function lightboxPhotos(
  chalet: Pick<SiteChalet, "id">,
  allPhotos: SitePhoto[],
): SitePhoto[] {
  const own = allPhotos.filter((photo) => photo.chaletId === chalet.id);
  const common = allPhotos.filter((photo) => photo.chaletId === null);
  const ordered = [
    ...own,
    ...common.filter((photo) => !photo.isHero),
    ...common.filter((photo) => photo.isHero),
  ];

  const seen = new Set<string>();
  return ordered.filter((photo) => {
    if (seen.has(photo.url)) return false;
    seen.add(photo.url);
    return true;
  });
}
