import { cn } from "@/lib/cn";

import { external, pill, SiteContainer } from "./site-ui";

/** Faixa terracota "Tem uma data em mente?", com o WhatsApp geral (celular e computador). */
export function FinalCta({ whatsappHref }: { whatsappHref: string | null }) {
  return (
    <section aria-labelledby="titulo-chamada" className="pt-14 lg:py-[88px]">
      <SiteContainer>
        <div className="bg-site-clay text-site-paper flex flex-col gap-2.5 rounded-[26px] px-[22px] py-7 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-7 lg:rounded-[32px] lg:p-14">
          <div className="flex max-w-[620px] flex-col gap-2.5 lg:gap-2">
            <h2
              id="titulo-chamada"
              className="font-display m-0 text-[30px] leading-[1.1] font-normal lg:text-[44px] lg:leading-[1.05]"
            >
              Tem uma data em mente?
            </h2>
            <span className="lg:text-[18px]">
              Mande uma mensagem. A gente responde com o orçamento e tira suas dúvidas.
            </span>
          </div>
          {whatsappHref ? (
            <a
              href={whatsappHref}
              {...external}
              className={cn(
                pill.base,
                pill.paper,
                "mt-2 h-[52px] w-full lg:mt-0 lg:h-[58px] lg:w-auto lg:px-[30px]",
              )}
            >
              Falar no WhatsApp
            </a>
          ) : null}
        </div>
      </SiteContainer>
    </section>
  );
}
