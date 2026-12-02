import { cn } from "@/lib/cn";

import type { SiteHost as SiteHostData } from "../domain/types";
import { SitePhoto } from "./site-photo";
import { Eyebrow, external, pill, SectionTitle, SiteContainer, WhatsappIcon } from "./site-ui";

/** Parágrafos da história: o texto do banco separa um do outro por uma linha em branco. */
function paragraphs(story: string): string[] {
  return story
    .split(/\n\s*\n/)
    .map((text) => text.trim())
    .filter(Boolean);
}

/**
 * "A anfitriã": foto, história e, se a dona aprovou, a frase em destaque.
 * Celular: foto em cima e texto embaixo. Computador: lado a lado.
 */
export function SiteHost({
  host,
  whatsappHref,
}: {
  host: SiteHostData;
  whatsappHref: string | null;
}) {
  return (
    <section
      id="anfitria"
      aria-labelledby="titulo-anfitria"
      className="scroll-mt-4 pt-14 lg:pt-[88px]"
    >
      <SiteContainer className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-14">
        <SitePhoto
          photo={host.photo}
          fallbackLabel={host.name}
          label={`${host.name}, a anfitriã`}
          sizes="(min-width: 1024px) 45vw, 100vw"
          imageClassName="object-[center_30%] lg:object-[center_35%]"
          className="h-[400px] rounded-3xl lg:h-[560px] lg:flex-[1_1_420px] lg:rounded-[28px]"
          labelClassName="bottom-4 left-4 px-3 py-1.5 text-[13px] lg:bottom-5 lg:left-5"
        />
        <div className="flex flex-col gap-4 lg:flex-[1_1_480px] lg:gap-5">
          <Eyebrow>A anfitriã</Eyebrow>
          <SectionTitle id="titulo-anfitria">
            Um sonho antigo <em className="text-site-sea">em Guaratiba</em>
          </SectionTitle>
          {paragraphs(host.story).map((text) => (
            <p key={text} className="text-site-ink-soft m-0">
              {text}
            </p>
          ))}
          {host.quote ? (
            <blockquote className="border-site-clay m-0 mt-1 flex flex-col gap-2 border-l-2 pl-5 lg:mt-2 lg:pl-6">
              <p className="font-display text-site-sea m-0 text-[22px] leading-[1.3] italic lg:text-[28px]">
                “{host.quote}”
              </p>
              <cite className="text-site-muted not-italic">— {host.name}</cite>
            </blockquote>
          ) : null}
          {whatsappHref ? (
            <a
              href={whatsappHref}
              {...external}
              className={cn(
                pill.base,
                pill.whatsapp,
                "mt-2 h-[54px] w-full lg:mt-0 lg:w-auto lg:self-start",
              )}
            >
              <WhatsappIcon />
              Falar com a {host.name}
            </a>
          ) : null}
        </div>
      </SiteContainer>
    </section>
  );
}
