import { cn } from "@/lib/cn";

import type { SitePhoto as SitePhotoData } from "../domain/types";
import { SitePhoto } from "./site-photo";
import { external, pill, WhatsappIcon } from "./site-ui";

interface SiteHeroProps {
  hero: SitePhotoData | null;
  maxGuests: number;
  /** Link do "Falar no WhatsApp" (mensagem geral); null sem WhatsApp cadastrado. */
  whatsappHref: string | null;
}

export function SiteHero({ hero, maxGuests, whatsappHref }: SiteHeroProps) {
  const guests = maxGuests > 0 ? `para até ${maxGuests} pessoas ` : "";

  return (
    <section
      id="topo"
      aria-labelledby="titulo-capa"
      className="mx-auto flex w-full max-w-[1240px] flex-col gap-[18px] px-5 pt-1 lg:flex-row lg:items-center lg:gap-12 lg:px-10 lg:pt-6"
    >
      <SitePhoto
        photo={hero}
        fallbackLabel="Bangalôs de praia"
        priority
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="bg-site-sea h-[420px] shrink-0 rounded-[26px] lg:order-2 lg:h-[560px] lg:flex-[1_1_520px] lg:rounded-[28px]"
        labelClassName="bottom-3.5 left-3.5 px-[11px] py-[5px] lg:bottom-16 lg:left-5 lg:px-3 lg:py-1.5 lg:text-[13px]"
      />
      <div className="flex flex-col gap-[18px] lg:flex-[1_1_420px] lg:gap-6">
        <span className="text-site-clay-ink text-[12px] font-semibold tracking-[0.16em] uppercase lg:text-[13px]">
          Bangalôs de praia no sul da Bahia
        </span>
        <h1
          id="titulo-capa"
          className="font-display m-0 text-[48px] leading-none font-normal tracking-[-0.02em] lg:text-[76px] lg:leading-[0.98]"
        >
          Pé na areia, <em className="text-site-sea italic">sem pressa.</em>
        </h1>
        <p className="text-site-ink-soft m-0 max-w-[460px] text-[17px] lg:text-[19px]">
          Bangalôs {guests}em Guaratiba, Prado, com ar-condicionado, mezanino e cozinha. Você
          reserva direto com a gente, sem taxa de plataforma.
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href="#reservar"
            className={cn(pill.base, pill.clay, "h-[54px] w-full px-7 lg:w-auto")}
          >
            Ver datas livres
          </a>
          {whatsappHref ? (
            <a
              href={whatsappHref}
              {...external}
              className={cn(pill.base, pill.outline, "hidden h-[54px] px-[26px] lg:inline-flex")}
            >
              <WhatsappIcon />
              Falar no WhatsApp
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}
