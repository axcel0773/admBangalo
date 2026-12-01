/** Foto na ordem atual, com o grupo em que aparece na tela (bangalô ou null = área comum). */
export interface OrderedPhoto {
  id: string;
  group: string | null;
}

/**
 * Nova ordem (ids) depois de mover uma foto para cima ou para baixo dentro do grupo dela.
 * Fotos de outros grupos não mudam de lugar. Devolve null quando não há para onde mover.
 */
export function movedOrder(
  photos: OrderedPhoto[],
  id: string,
  direction: "up" | "down",
): string[] | null {
  const index = photos.findIndex((photo) => photo.id === id);
  const photo = photos[index];
  if (!photo) return null;

  const step = direction === "up" ? -1 : 1;
  let neighbor = index + step;
  while (neighbor >= 0 && neighbor < photos.length && photos[neighbor]?.group !== photo.group) {
    neighbor += step;
  }
  const other = photos[neighbor];
  if (!other) return null;

  const ids = photos.map((item) => item.id);
  ids[index] = other.id;
  ids[neighbor] = photo.id;
  return ids;
}

/** Agrupa as fotos para a tela da dona: área comum primeiro, depois cada bangalô na ordem dada. */
export function groupPhotos<T extends { chaletId: string | null }>(
  photos: T[],
  chalets: { id: string; name: string }[],
): { id: string | null; title: string; photos: T[] }[] {
  const common = { id: null, title: "Área comum", photos: photos.filter((p) => !p.chaletId) };
  const known = new Set(chalets.map((chalet) => chalet.id));
  const byChalet = chalets.map((chalet) => ({
    id: chalet.id,
    title: chalet.name,
    photos: photos.filter((photo) => photo.chaletId === chalet.id),
  }));
  // Foto de bangalô que não está na lista (excluído): vai para a área comum, para não sumir.
  common.photos.push(...photos.filter((photo) => photo.chaletId && !known.has(photo.chaletId)));
  return [common, ...byChalet];
}
