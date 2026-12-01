import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import {
  getPublicSite,
  PublicSitePage,
  publicSiteMetadata,
  readBookingParams,
  SiteJsonLd,
} from "@/features/site";
import { siteOrigin, siteSlug } from "@/lib/site-env";

/**
 * Página pública de reservas (sem login). Vai no campo "Site" do perfil do Google Empresa.
 * Dinâmica: as datas ocupadas são lidas a cada visita (duas funções leves do banco).
 */
interface ReservarPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const PATH = "/reservar";

async function load() {
  // Sempre na hora da visita: sem isto o build pré-renderiza a página (datas velhas ou um 404
  // congelado, já que no build não há SITE_SLUG nem banco).
  await connection();
  const slug = siteSlug();
  return slug ? getPublicSite({ slug, preview: false }) : null;
}

export async function generateMetadata(): Promise<Metadata> {
  const data = await load();
  if (!data) return { title: "Página não encontrada", robots: { index: false } };
  return publicSiteMetadata(data.site, `${siteOrigin()}${PATH}`);
}

export default async function ReservarPage({ searchParams }: ReservarPageProps) {
  const data = await load();
  if (!data) notFound();

  return (
    <>
      <SiteJsonLd site={data.site} url={`${siteOrigin()}${PATH}`} />
      <PublicSitePage data={data} initial={readBookingParams(await searchParams, data)} />
    </>
  );
}
