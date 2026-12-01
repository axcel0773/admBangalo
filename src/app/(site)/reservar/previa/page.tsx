import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { getCurrentOwner } from "@/features/auth/session";
import { getPublicSite, PublicSitePage, readBookingParams } from "@/features/site";
import { siteSlug } from "@/lib/site-env";

/**
 * "Ver como fica" (Configurações › Página do site): a dona vê a página mesmo desligada.
 * Rota separada da /reservar para a página pública não depender de cookies.
 */
export const metadata: Metadata = {
  title: { absolute: "Prévia da página do site" },
  robots: { index: false, follow: false },
};

interface PreviewPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function PreviewPage({ searchParams }: PreviewPageProps) {
  const owner = await getCurrentOwner();
  if (!owner) redirect("/login?next=/reservar/previa");

  const slug = siteSlug();
  const data = slug ? await getPublicSite({ slug, preview: true }) : null;
  if (!data) notFound();

  return (
    <>
      <p
        role="status"
        className="bg-site-ink text-site-sand m-0 px-5 py-2.5 text-center text-[14px] font-semibold"
      >
        Prévia: só você está vendo.{" "}
        <a href="/configuracoes/site" className="text-site-peach">
          Voltar às configurações
        </a>
      </p>
      <PublicSitePage data={data} initial={readBookingParams(await searchParams, data)} />
    </>
  );
}
