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
import { SiteAmenities } from "./site-amenities";
import { SiteFaq } from "./site-faq";
import { SiteFooter } from "./site-footer";
import { SiteGallery } from "./site-gallery";
import { navLinks, SiteHeader } from "./site-header";
import { SiteHero } from "./site-hero";
import { SiteHighlights } from "./site-highlights";
import { SiteHost } from "./site-host";
import { SiteInstagram } from "./site-instagram";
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

  const hasAmenities = site.amenities.length > 0 || site.houseRules.length > 0;
  const header = (
    <SiteHeader
      businessName={site.businessName}
      links={navLinks({ amenities: hasAmenities, faqs: site.faqs.length > 0 })}
    />
  );
  const amenities = <SiteAmenities amenities={site.amenities} houseRules={site.houseRules} />;
  const hero = (
    <SiteHero hero={site.hero} maxGuests={maxGuestsOf(site.chalets)} whatsappHref={generalHref} />
  );
  const hostAndFaq = (
    <>
      {site.host ? <SiteHost host={site.host} whatsappHref={generalHref} /> : null}
      <SiteFaq faqs={site.faqs} hostName={site.host?.name ?? null} whatsappHref={generalHref} />
    </>
  );
  const end = (
    <>
      <SiteLocation
        businessName={site.businessName}
        addressLine={site.addressLine}
        mapsQuery={site.mapsQuery}
        chalets={site.chalets}
      />
      <SiteInstagram instagramUrl={site.instagramUrl} photos={site.instagramPhotos} />
      <FinalCta whatsappHref={generalHref} />
      <SiteFooter
        businessName={site.businessName}
        addressLine={site.addressLine}
        instagramUrl={site.instagramUrl}
      />
    </>
  );

  // Sem bangalô no site (ainda), a página mostra só a apresentação e o contato.
  if (!initial) {
    return (
      <>
        {header}
        <main>
          {hero}
          {amenities}
          {hostAndFaq}
          {end}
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
          minNights: site.minNights,
          energyNote: site.energyNote,
          today,
        }}
      >
        <main>
          {hero}
          <BookingBar />
          <SiteHighlights chalets={site.chalets} />
          <ChaletShowcase chalets={site.chalets} today={today} photos={site.photos} />
          <SiteGallery photos={site.gallery} chalets={site.chalets} />
          {amenities}
          <BookingPlanner />
          <HowToBook />
          {hostAndFaq}
          {end}
        </main>
        <MobileBookingBar />
      </BookingProvider>
    </>
  );
}
