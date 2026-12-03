import type { Metadata } from "next";
import type { ReactNode } from "react";

/**
 * Nada do app instalável aqui: sem manifest (o Chrome não oferece "Instalar app",
 * que abriria o admBangalo) e sem modo app no iPhone. O service worker também
 * não é registrado nesta página (ServiceWorkerRegistration).
 */
export const metadata: Metadata = {
  manifest: null,
  applicationName: null,
  appleWebApp: { capable: false },
};

/**
 * Página pública (fora do app logado): sem BottomNav nem Sidebar, sempre clara.
 * O tema escuro do app muda só os tokens do app; aqui a paleta é a site-*, fixa.
 */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div
      data-site-page
      className="bg-site-sand text-site-ink min-h-dvh text-[16px] leading-[1.55] [color-scheme:light] lg:text-[17px]"
    >
      {children}
    </div>
  );
}
