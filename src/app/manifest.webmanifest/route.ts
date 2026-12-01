import { appManifest } from "./manifest";

/**
 * Rota comum em vez da convenção app/manifest.ts: a convenção põe o <link rel="manifest">
 * em TODAS as páginas, e na página pública o Chrome ofereceria "Instalar app" (que abre o app).
 * O link fica só no layout raiz, e a página pública o desliga (manifest: null).
 */
export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(appManifest()), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
