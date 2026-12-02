/**
 * Perfil do Instagram. A dona pode colar "@usuario", "instagram.com/usuario" ou o link
 * completo; guardamos sempre https://www.instagram.com/usuario/ (o banco confere o formato).
 */

const HANDLE = /^[A-Za-z0-9._]{1,30}$/;
const PROFILE_URL = /^https:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?$/;

/** Texto digitado → URL do perfil. Vazio → null; texto que não é um perfil → undefined. */
export function normalizeInstagram(value: string): string | null | undefined {
  const text = value.trim();
  if (!text) return null;

  let handle: string | undefined;
  if (text.startsWith("@")) {
    handle = text.slice(1);
  } else {
    try {
      const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
      const host = url.hostname.toLowerCase();
      if (host !== "instagram.com" && host !== "www.instagram.com") return undefined;
      handle = url.pathname.split("/").filter(Boolean)[0];
    } catch {
      return undefined;
    }
  }
  return handle && HANDLE.test(handle) ? `https://www.instagram.com/${handle}/` : undefined;
}

/** https://www.instagram.com/usuario/ → "usuario" (sem o @). null se não for um perfil. */
export function instagramHandle(url: string | null): string | null {
  return url?.match(PROFILE_URL)?.[1] ?? null;
}

export function isInstagramUrl(value: string): boolean {
  return PROFILE_URL.test(value);
}
