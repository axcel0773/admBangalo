/** Rotas abertas sem login. */
// /ical: link de calendário lido pelo Airbnb/Booking, sem login (só datas ocupadas).
// /api/cron: chamado pelo cron da Vercel; a própria rota confere o segredo (CRON_SECRET).
// /reservar: página pública do site; só dados do bangalô e datas ocupadas (funções public_site*).
export const PUBLIC_PATHS = ["/login", "/auth", "/offline", "/ical", "/api/cron", "/reservar"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
