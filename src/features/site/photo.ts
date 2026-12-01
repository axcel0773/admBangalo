/** Fotos da página pública: bucket PÚBLICO à parte (o chalet-photos continua privado). */
export const SITE_PHOTO_BUCKET = "site-photos";
export const SITE_PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
export const SITE_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** <owner_id>/<uuid>.jpg */
export function sitePhotoPath(input: { ownerId: string; id: string; contentType: string }): string {
  return `${input.ownerId}/${input.id}.${EXTENSIONS[input.contentType] ?? "jpg"}`;
}

/** Só aceita caminhos da pasta do próprio dono, no formato de `sitePhotoPath`. */
export function isOwnSitePhotoPath(path: string, ownerId: string): boolean {
  return new RegExp(`^${ownerId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(path);
}

export function sitePhotoProblem(file: { type: string; size: number }): string | null {
  if (!(TYPES as readonly string[]).includes(file.type)) return "Use uma foto JPG, PNG ou WebP.";
  if (file.size > SITE_PHOTO_MAX_BYTES) return "A foto ficou grande demais. Tente outra.";
  return null;
}
