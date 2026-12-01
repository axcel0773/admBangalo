"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { isPublicSitePath } from "@/lib/public-paths";

let registered = false;

/**
 * Registra o service worker do app (cache offline, notificações) em todas as telas,
 * MENOS na página pública /reservar: o visitante que vem do Google não instala nada do app.
 */
export function ServiceWorkerRegistration() {
  const pathname = usePathname();

  useEffect(() => {
    // window.serwist vem do @serwist/next (tipos em @serwist/next/typings); não existe no `next dev`.
    if (registered || isPublicSitePath(pathname) || !window.serwist) return;
    registered = true;
    void window.serwist.register();
  }, [pathname]);

  return null;
}
