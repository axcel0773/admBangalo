/** Página desligada (ou sem SITE_SLUG): resposta 404 neutra, sem links para o app. */
export default function SiteNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="font-display m-0 text-[32px] font-normal">Página indisponível</h1>
      <p className="text-site-ink-soft m-0 max-w-sm">
        Esta página está fora do ar no momento. Tente de novo mais tarde.
      </p>
    </main>
  );
}
