import Image from "next/image";

import { cn } from "@/lib/cn";

import type { SitePhoto as SitePhotoData } from "../domain/types";

interface SitePhotoProps {
  photo: SitePhotoData | null | undefined;
  /** Texto do bloco de cor quando ainda não há foto (ex.: nome do bangalô). */
  fallbackLabel?: string;
  /** Etiqueta sobre a foto; por padrão, a legenda da foto. */
  label?: string | null;
  sizes: string;
  priority?: boolean;
  className?: string;
  /** Classes extras da imagem (ex.: object-position). */
  imageClassName?: string;
  labelClassName?: string;
}

/**
 * Foto com cantos arredondados e etiqueta opcional. As fotos já chegam reduzidas
 * (1600 px, JPEG 0,8) do envio, por isso vão sem o otimizador de imagens da Vercel.
 * Sem foto, mostra um bloco de cor com o nome; nunca uma ilustração.
 */
export function SitePhoto({
  photo,
  fallbackLabel,
  label,
  sizes,
  priority = false,
  className,
  imageClassName,
  labelClassName,
}: SitePhotoProps) {
  const tag = label === undefined ? photo?.caption : label;

  return (
    <div className={cn("bg-site-photo relative overflow-hidden", className)}>
      {photo ? (
        <Image
          src={photo.url}
          alt={photo.alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized
          // Dentro de um botão que abre a galeria (group), a foto aproxima de leve ao passar o mouse.
          className={cn(
            "object-cover transition-transform duration-500 ease-(--ease-out-soft) group-hover/foto:scale-[1.04]",
            imageClassName,
          )}
        />
      ) : (
        <span className="font-display text-site-muted absolute inset-0 flex items-center justify-center p-4 text-center text-[22px]">
          {fallbackLabel}
        </span>
      )}
      {photo && tag ? (
        <span
          className={cn(
            "bg-site-paper text-site-ink absolute bottom-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[12px]",
            labelClassName,
          )}
        >
          {tag}
        </span>
      ) : null}
    </div>
  );
}
