import { Instagram } from "lucide-react";

import { cn } from "@/lib/cn";

import { instagramHandle } from "../domain/instagram";
import type { SitePhoto as SitePhotoData } from "../domain/types";
import { SitePhoto } from "./site-photo";
import { Eyebrow, external, pill, SectionTitle, SiteContainer } from "./site-ui";

/**
 * "No Instagram": fotos escolhidas pela dona (até 6), cada uma com link para o perfil.
 * Sem o link do perfil a seção não aparece; sem fotos, mostra só o título e o botão.
 */
export function SiteInstagram({
  instagramUrl,
  photos,
}: {
  instagramUrl: string | null;
  photos: SitePhotoData[];
}) {
  const handle = instagramHandle(instagramUrl);
  if (!instagramUrl || !handle) return null;

  return (
    <section
      id="instagram"
      aria-labelledby="titulo-instagram"
      className="scroll-mt-4 pt-14 lg:pt-[88px]"
    >
      <SiteContainer className="flex flex-col gap-4 lg:grid lg:grid-cols-[1fr_auto] lg:items-end lg:gap-x-6 lg:gap-y-7">
        <div className="flex flex-col gap-1.5 lg:gap-2.5">
          <Eyebrow>No Instagram</Eyebrow>
          <SectionTitle id="titulo-instagram">
            Viva antes <em className="text-site-sea">de chegar</em>
          </SectionTitle>
        </div>
        <a
          href={instagramUrl}
          {...external}
          className={cn(
            pill.base,
            pill.outline,
            "order-3 h-[50px] w-full px-[22px] lg:order-none lg:w-auto",
          )}
        >
          <Instagram className="size-5" strokeWidth={1.8} aria-hidden="true" />@{handle}
        </a>
        {photos.length > 0 ? (
          <ul className="m-0 grid list-none grid-cols-3 gap-1.5 p-0 lg:col-span-2 lg:grid-cols-6 lg:gap-3">
            {photos.map((photo) => (
              <li key={photo.url}>
                <a
                  href={instagramUrl}
                  {...external}
                  aria-label={`Ver no Instagram: ${photo.alt}`}
                  className="focus-visible:outline-site-sea relative block aspect-square overflow-hidden rounded-[14px] lg:rounded-[18px]"
                >
                  <SitePhoto
                    photo={photo}
                    label={null}
                    sizes="(min-width: 1024px) 17vw, 33vw"
                    className="size-full"
                  />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </SiteContainer>
    </section>
  );
}
