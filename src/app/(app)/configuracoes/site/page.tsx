import type { Metadata } from "next";

import { routes } from "@/components/layout/navigation";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { requireOwner } from "@/features/auth/session";
import { listChalets } from "@/features/chalets";
import {
  getOwnerSite,
  SiteAmenitiesCard,
  SiteExtrasForm,
  SiteFaqsCard,
  SiteHostCard,
  SiteHouseRulesCard,
  SitePhotosCard,
  SiteSettingsForm,
} from "@/features/site";
import { siteOrigin, siteSlug } from "@/lib/site-env";

export const metadata: Metadata = { title: "Página do site" };

/** Configurações › Página do site: link, contato e fotos da página pública de reservas. */
export default async function SiteSettingsPage() {
  const [owner, site, chalets] = await Promise.all([requireOwner(), getOwnerSite(), listChalets()]);
  const settings = site.settings;
  const slug = siteSlug();

  // O link /reservar mostra a página cujo slug está no SITE_SLUG da Vercel.
  const notice = !settings
    ? "Preencha o contato e salve para criar a página."
    : slug !== settings.slug
      ? "O link ainda não está ligado a esta página. Peça para quem cuida do app configurar o endereço."
      : null;

  return (
    <>
      <PageHeader title="Página do site" back={{ href: routes.settings, label: "Configurações" }} />
      <PageBody className="flex max-w-3xl flex-col gap-4 md:gap-6">
        <SiteSettingsForm
          pageUrl={`${siteOrigin()}/reservar`}
          previewHref="/reservar/previa"
          notice={notice}
          settings={{
            enabled: settings?.enabled ?? false,
            whatsappPhone: settings?.whatsapp_phone ?? null,
            addressLine: settings?.address_line ?? null,
            mapsQuery: settings?.maps_query ?? null,
          }}
        />
        <SiteExtrasForm
          extras={{
            minNights: settings?.min_nights ?? 2,
            energyNote: settings?.energy_note ?? null,
            instagramUrl: settings?.instagram_url ?? null,
          }}
        />
        <SiteAmenitiesCard amenities={site.amenities} />
        <SiteHouseRulesCard rules={site.houseRules} />
        <SiteFaqsCard faqs={site.faqs} />
        <SiteHostCard
          ownerId={owner.id}
          host={{
            name: settings?.host_name ?? null,
            story: settings?.host_story ?? null,
            quote: settings?.host_quote ?? null,
            photoUrl: site.hostPhotoUrl,
          }}
        />
        <SitePhotosCard
          ownerId={owner.id}
          photos={site.photos}
          chalets={chalets.map((chalet) => ({ id: chalet.id, name: chalet.name }))}
        />
      </PageBody>
    </>
  );
}
