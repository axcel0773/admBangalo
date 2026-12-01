/** Rotas abertas sem login. */
// /ical: link de calendário lido pelo Airbnb/Booking, sem login (só datas ocupadas).
// /api/cron: chamado pelo cron da Vercel; a própria rota confere o segredo (CRON_SECRET).
// /reservar: página pública do site; só dados do bangalô e datas ocupadas (funções public_site*).
// /acesso: link secreto que libera a tela de login neste aparelho (src/lib/access-gate.ts).
export const PUBLIC_PATHS = [
  "/login",
  "/auth",
  "/offline",
  "/ical",
  "/api/cron",
  "/reservar",
  "/acesso",
];

/**
 * Abertas para qualquer pessoa, mesmo com a porta do app ligada. As outras públicas
 * (/login, /offline) só abrem com o cookie do link de acesso.
 * /auth: o link do e-mail só funciona com um token válido do Supabase.
 */
const OPEN_PATHS = ["/reservar", "/ical", "/api/cron", "/auth", "/acesso"];

function matches(pathname: string, paths: string[]): boolean {
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function isPublicPath(pathname: string): boolean {
  return matches(pathname, PUBLIC_PATHS);
}

/** Rota que qualquer um abre, mesmo sem o link de acesso (a página pública, o iCal…). */
export function isOpenPath(pathname: string): boolean {
  return matches(pathname, OPEN_PATHS);
}

/** Página pública de reservas: o que vem do Google. Nada dela pode levar ao app. */
export const PUBLIC_SITE_PATH = "/reservar";

export function isPublicSitePath(pathname: string): boolean {
  return pathname === PUBLIC_SITE_PATH || pathname.startsWith(`${PUBLIC_SITE_PATH}/`);
}
