/**
 * Porta do app: sem login, só entra na tela de login quem abriu o link secreto
 * `/acesso/<LOGIN_ACCESS_KEY>` naquele aparelho (fica um cookie por ~1 ano).
 * Sem o cookie, /login e todas as telas do app respondem 404, como se não existissem.
 * A página pública /reservar continua aberta para todos.
 *
 * Funções puras (Web Crypto): rodam no proxy, na rota /acesso e nos testes.
 */

export const ACCESS_COOKIE = "adm_acesso";
/** ~400 dias: o máximo que o Chrome guarda um cookie. */
export const ACCESS_MAX_AGE = 400 * 24 * 60 * 60;
/** Chave curta demais dá para adivinhar: com menos que isso o link não funciona. */
export const ACCESS_KEY_MIN_LENGTH = 24;

export interface AccessGate {
  /** A porta está ligada (LOGIN_ACCESS_KEY definida). Sem ela, o app funciona como antes. */
  enabled: boolean;
  /** Chave válida para o link; null quando a variável existe mas é curta demais. */
  key: string | null;
}

export function accessGate(env: Record<string, string | undefined> = process.env): AccessGate {
  const raw = env.LOGIN_ACCESS_KEY?.trim() ?? "";
  if (!raw) return { enabled: false, key: null };
  return { enabled: true, key: raw.length >= ACCESS_KEY_MIN_LENGTH ? raw : null };
}

/** Valor do cookie: hash da chave (a chave em si não fica gravada no aparelho). */
export async function accessToken(key: string): Promise<string> {
  const data = new TextEncoder().encode(`adm-acesso:${key}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Comparação sem atalho (o tempo não revela quantos caracteres bateram). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

export async function hasAccess(cookieValue: string | undefined, key: string): Promise<boolean> {
  if (!cookieValue) return false;
  return safeEqual(cookieValue, await accessToken(key));
}

export function accessCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: ACCESS_MAX_AGE,
  };
}

/** Resposta de quem não tem acesso: 404 neutro, sem nome do app nem links. */
export const BLOCKED_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Página não encontrada</title>
</head>
<body style="margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;background:#f3ece0;color:#1f2a2e;text-align:center;padding:24px">
<main><h1 style="font-weight:500;margin:0 0 8px">Página não encontrada</h1><p style="margin:0;color:#5b6468">Confira o endereço.</p></main>
</body>
</html>`;

export const BLOCKED_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
