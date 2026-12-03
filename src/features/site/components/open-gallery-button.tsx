import { Images } from "lucide-react";

import { cn } from "@/lib/cn";

import { LightboxTrigger, type LightboxPhoto } from "./photo-lightbox";

/**
 * "Ver as N fotos": pílula escura sobre a foto grande de cada bangalô. Abre a galeria em tela
 * cheia com as fotos dele e as da área comum. Só aparece com 2 ou mais fotos.
 */
export function OpenGalleryButton({
  title,
  photos,
  className,
}: {
  title: string;
  photos: LightboxPhoto[];
  className?: string;
}) {
  if (photos.length < 2) return null;

  return (
    <LightboxTrigger
      title={title}
      photos={photos}
      className={cn(
        "bg-site-ink text-site-sand hover:bg-site-night focus-visible:outline-site-sea absolute z-10 inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-[background-color,transform] duration-200 hover:-translate-y-0.5 active:scale-[0.97] lg:gap-2 lg:px-4 lg:text-[14px]",
        className,
      )}
    >
      <Images className="size-[15px] lg:size-4" strokeWidth={1.8} aria-hidden="true" />
      Ver as {photos.length} fotos
    </LightboxTrigger>
  );
}
