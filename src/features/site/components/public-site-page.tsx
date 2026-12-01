import type { BookingState } from "../domain/booking";
import { maxGuestsOf } from "../domain/labels";
import { generalMessage, whatsappUrl } from "../domain/whatsapp";
import type { PublicSite } from "../services/get-public-site";
import { BookingBar } from "./booking-bar";
import { BookingPlanner } from "./booking-planner";
import { BookingProvider } from "./booking-state";
import { ChaletShowcase } from "./chalet-showcase";
import { FinalCta } from "./final-cta";
import { HowToBook } from "./how-to-book";
import { MobileBookingBar } from "./mobile-booking-bar";
import { SiteFooter } from "./site-footer";
import { SiteGallery } from "./site-gallery";
import { SiteHeader } from "./site-header";
import { SiteHero } from "./site-hero";
import { SiteHighlights } from "./site-highlights";
import { SiteLocation } from "./site-location";

/**
 * A página pública inteira (/reservar e a prévia da dona). Só o planejador e as duas barras
 * são cliente (BookingProvider); o resto continua Server Component, passado como children.
 */
export function PublicSitePage({
  data,
  initial,
}: {
  data: PublicSite;
  initial: BookingState | null;
}) {
  const { site, busy, today } = data;
  const generalHref = site.whatsappPhone
    ? whatsappUrl(site.whatsappPhone, generalMessage(site.businessName))
    : null;

  const header = <SiteHeader businessName={site.businessName} />;
  const hero = (
    <SiteHero hero={site.hero} maxGuests={maxGuestsOf(site.chalets)} whatsappHref={generalHref} />
  );
  const after = (
    <>
      <HowToBook />
      <SiteLocation
        businessName={site.businessName}
        addressLine={site.addressLine}
        mapsQuery={site.mapsQuery}
        chalets={site.chalets}
      />
      <FinalCta whatsappHref={generalHref} />
      <SiteFooter businessName={site.businessName} addressLine={site.addressLine} />
    </>
  );

  // Sem bangalô no site (ainda), a página mostra só a apresentação e o contato.
  if (!initial) {
    return (
      <>
        {header}
        <main>
          {hero}
          {after}
        </main>
      </>
    );
  }

  return (
    <>
      {header}
      <BookingProvider
        initial={initial}
        data={{
          chalets: site.chalets,
          busy,
          fees: site.fees,
          packages: site.packages,
          whatsappPhone: site.whatsappPhone,
          today,
        }}
      >
        <main>
          {hero}
          <BookingBar />
          <SiteHighlights chalets={site.chalets} />
          <ChaletShowcase chalets={site.chalets} today={today} />
          <SiteGallery photos={site.gallery} chalets={site.chalets} />
          <BookingPlanner />
          {after}
        </main>
        <MobileBookingBar />
      </BookingProvider>
    </>
  );
}
