import type { SiteChalet, SitePhoto } from "./types";

/** Quanto o dedo precisa andar de lado (px) para trocar de foto. */
export const SWIPE_THRESHOLD = 40;

/** Próximo índice dando a volta no fim (a galeria é circular, como no protótipo). */
export function wrapIndex(index: number, total: number): number {
  return total <= 0 ? 0 : ((index % total) + total) % total;
}

/** Deslizar para a esquerda mostra a próxima foto; para a direita, a anterior. */
export function swipeStep(deltaX: number, threshold = SWIPE_THRESHOLD): -1 | 0 | 1 {
  if (deltaX <= -threshold) return 1;
  if (deltaX >= threshold) return -1;
  return 0;
}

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
