import { cn } from "@/lib/cn";

import type { SiteChalet, SitePhoto as SitePhotoData } from "../domain/types";
import { shortChaletName } from "../domain/whatsapp";
import { LightboxTrigger } from "./photo-lightbox";
import { SitePhoto } from "./site-photo";
import { Eyebrow, SectionTitle, SiteContainer } from "./site-ui";

const GALLERY_LIMIT = 4;

/** Mosaico do protótipo: 4 colunas × 2 linhas no desktop, 2 colunas no celular. */
const TILE_CLASSES = [
  "col-span-2 h-[260px] lg:col-span-1 lg:row-span-2 lg:h-auto",
  "col-span-2 h-[200px] lg:h-auto",
  "h-[220px] lg:row-span-2 lg:h-auto",
  "h-[220px] lg:col-span-2 lg:h-auto",
];

/** "Por dentro do Sora" quando todas as fotos são de um bangalô (ou da área comum); senão, geral. */
export function galleryTitle(photos: SitePhotoData[], chalets: SiteChalet[]): string {
  const owners = new Set(
    photos.map((photo) => photo.chaletId).filter((id): id is string => id !== null),
  );
  const [only] = [...owners];
  const chalet = owners.size === 1 ? chalets.find((item) => item.id === only) : undefined;
  return chalet ? `Por dentro do ${shortChaletName(chalet.name)}` : "Por dentro dos bangalôs";
}

export function SiteGallery({
  photos,
  chalets,
}: {
  photos: SitePhotoData[];
  chalets: SiteChalet[];
}) {
  if (photos.length === 0) return null;
  const shown = photos.slice(0, GALLERY_LIMIT);
  const title = galleryTitle(shown, chalets);
  // Tocar numa foto do mosaico abre a galeria em tela cheia com TODAS as fotos da galeria.
  const lightbox = photos.map(({ url, alt, caption }) => ({ url, alt, caption }));

  return (
    <section id="fotos" aria-labelledby="titulo-galeria" className="pt-14 lg:pt-[88px]">
      <SiteContainer className="flex flex-col gap-4 lg:gap-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between lg:gap-6">
          <div className="flex flex-col gap-1.5 lg:gap-2.5">
            <Eyebrow>Galeria</Eyebrow>
            <SectionTitle id="titulo-galeria">{title}</SectionTitle>
          </div>
          <p className="text-site-ink-soft m-0 max-w-[420px] text-[15px] lg:text-[17px]">
            Madeira, bambu e mármore, com luz quente à noite. E a piscina do condomínio a poucos
            passos.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:grid-rows-[280px_280px] lg:gap-3">
          {shown.map((photo, index) => (
            <LightboxTrigger
              key={photo.url}
              title={title}
              photos={lightbox}
              index={index}
              zoomHint
              aria-label={`Ver a foto em tela cheia: ${photo.alt}`}
              className={cn(
                "focus-visible:outline-site-sea block overflow-hidden rounded-[18px] lg:rounded-[22px]",
                TILE_CLASSES[index],
              )}
            >
              <SitePhoto
                photo={photo}
                sizes={
                  index === 1 || index === 3
                    ? "(min-width: 1024px) 50vw, 100vw"
                    : "(min-width: 1024px) 25vw, 50vw"
                }
                className="size-full"
              />
            </LightboxTrigger>
          ))}
        </div>
      </SiteContainer>
    </section>
  );
}
