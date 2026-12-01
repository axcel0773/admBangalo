import type { ReactNode } from "react";

/**
 * Página pública (fora do app logado): sem BottomNav nem Sidebar, sempre clara.
 * O tema escuro do app muda só os tokens do app; aqui a paleta é a site-*, fixa.
 */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-site-sand text-site-ink min-h-dvh text-[16px] leading-[1.55] [color-scheme:light] lg:text-[17px]">
      {children}
    </div>
  );
}
