import { cn } from "@/lib/cn";
import { formatCurrencyRounded } from "@/lib/format";

import { fromPrice } from "../domain/estimate";
import { lightboxPhotos } from "../domain/lightbox";
import type { SiteChalet, SitePhoto as SitePhotoData } from "../domain/types";
import { shortChaletName } from "../domain/whatsapp";
import { OpenGalleryButton } from "./open-gallery-button";
import { LightboxTrigger } from "./photo-lightbox";
import { ShowDatesButton } from "./show-dates-button";
import { SitePhoto } from "./site-photo";
import { Eyebrow, SectionTitle, SiteContainer } from "./site-ui";

const SMALL_PHOTOS = 3;

/**
 * Foto grande e miniaturas. Tocar numa foto abre a galeria em tela cheia (as fotos do bangalô
 * e as da área comum) naquela foto; o botão "Ver as N fotos" abre na primeira.
 */
function ChaletPhotos({ chalet, allPhotos }: { chalet: SiteChalet; allPhotos: SitePhotoData[] }) {
  const [main, ...rest] = chalet.photos;
  const small = rest.slice(0, SMALL_PHOTOS);
  const gallery = lightboxPhotos(chalet, allPhotos).map(({ url, alt, caption }) => ({
    url,
    alt,
    caption,
  }));
  const indexOf = (photo: SitePhotoData) =>
    Math.max(
      0,
      gallery.findIndex((item) => item.url === photo.url),
    );

  return (
    <div className="grid grid-cols-3 gap-2 lg:flex-[1_1_520px] lg:gap-3">
      <div className="relative col-span-3">
        <SitePhoto
          photo={main}
          fallbackLabel={chalet.name}
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="h-[280px] rounded-[22px] lg:h-[400px] lg:rounded-3xl"
          labelClassName="right-3 bottom-3 left-auto lg:right-auto lg:bottom-2.5 lg:left-2.5"
        />
        {main ? (
          <OpenGalleryButton
            title={chalet.name}
            photos={gallery}
            className="bottom-3 left-3 lg:right-3 lg:bottom-3 lg:left-auto"
          />
        ) : null}
      </div>
      {small.map((photo) => (
        <LightboxTrigger
          key={photo.url}
          title={chalet.name}
          photos={gallery}
          index={indexOf(photo)}
          zoomHint
          aria-label={`Ver a foto em tela cheia: ${photo.alt}`}
          className="focus-visible:outline-site-sea block h-[104px] overflow-hidden rounded-[14px] lg:h-[150px] lg:rounded-[18px]"
        >
          <SitePhoto photo={photo} sizes="(min-width: 1024px) 17vw, 33vw" className="size-full" />
        </LightboxTrigger>
      ))}
    </div>
  );
}

function ChaletArticle({
  chalet,
  index,
  today,
  allPhotos,
}: {
  chalet: SiteChalet;
  index: number;
  today: string;
  allPhotos: SitePhotoData[];
}) {
  const shortName = shortChaletName(chalet.name);
  const price = formatCurrencyRounded(fromPrice(chalet, today));

  return (
    <article
      aria-labelledby={`bangalo-${chalet.id}`}
      className={cn(
        "flex flex-col gap-3.5 lg:flex-row lg:items-center lg:gap-14",
        index % 2 === 1 && "lg:flex-row-reverse",
      )}
    >
      <ChaletPhotos chalet={chalet} allPhotos={allPhotos} />
      <div className="flex flex-col gap-3.5 lg:flex-[1_1_380px] lg:gap-[18px]">
        {chalet.subtitle ? (
          <span className="text-site-muted text-[12px] tracking-[0.14em] uppercase lg:text-[13px]">
            {chalet.subtitle}
          </span>
        ) : null}
        <div className="flex items-baseline justify-between gap-2">
          <h3
            id={`bangalo-${chalet.id}`}
            className="font-display m-0 text-[32px] leading-[1.05] font-normal lg:text-[44px]"
          >
            {chalet.name}
          </h3>
          <span className="whitespace-nowrap lg:hidden">
            <span className="font-display text-[22px]">{price}</span>
            <span className="text-site-muted text-[14px]">/noite</span>
          </span>
        </div>
        {chalet.description ? (
          <p className="text-site-ink-soft m-0 text-[15px] lg:text-[17px]">{chalet.description}</p>
        ) : null}
        {chalet.highlights.length > 0 ? (
          <ul
            aria-label={`Destaques do ${chalet.name}`}
            className="m-0 flex list-none flex-wrap gap-1.5 p-0 lg:grid lg:grid-cols-2 lg:gap-x-4 lg:gap-y-2"
          >
            {chalet.highlights.map((item) => (
              <li
                key={item}
                className="border-site-line lg:text-site-ink-soft rounded-full border px-3 py-1 text-[13px] lg:rounded-none lg:border-0 lg:p-0 lg:text-[15px] lg:before:content-['·_']"
              >
                {item}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="lg:border-site-line flex flex-wrap items-center gap-5 lg:border-t lg:pt-2">
          <span className="hidden pt-3 lg:block">
            <span className="text-site-muted text-[14px]">a partir de</span>
            <br />
            <span className="font-display text-[32px]">{price}</span>
            <span className="text-site-muted"> / noite</span>
          </span>
          <ShowDatesButton chaletId={chalet.id} shortName={shortName} />
        </div>
      </div>
    </article>
  );
}

export function ChaletShowcase({
  chalets,
  today,
  photos,
}: {
  chalets: SiteChalet[];
  today: string;
  /** Todas as fotos da página, para a galeria em tela cheia. */
  photos: SitePhotoData[];
}) {
  return (
    <section id="bangalos" aria-labelledby="titulo-bangalos" className="pt-14 lg:pt-[72px] lg:pb-6">
      <SiteContainer className="flex flex-col gap-10 lg:gap-[72px]">
        <div className="flex flex-col gap-1.5 lg:gap-2.5">
          <Eyebrow>Os bangalôs</Eyebrow>
          <SectionTitle id="titulo-bangalos">Escolha o seu canto</SectionTitle>
        </div>
        {chalets.map((chalet, index) => (
          <ChaletArticle
            key={chalet.id}
            chalet={chalet}
            index={index}
            today={today}
            allPhotos={photos}
          />
        ))}
      </SiteContainer>
    </section>
  );
}
