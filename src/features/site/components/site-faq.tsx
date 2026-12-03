import { cn } from "@/lib/cn";

import type { SiteFaq as SiteFaqData } from "../domain/types";
import { Eyebrow, external, pill, SectionTitle, SiteContainer, WhatsappIcon } from "./site-ui";

/**
 * "Perguntas frequentes". Usa <details>/<summary> nativos (sem JavaScript): a primeira
 * pergunta já vem aberta. No celular o botão do WhatsApp fica depois da lista.
 */
export function SiteFaq({
  faqs,
  hostName,
  whatsappHref,
}: {
  faqs: SiteFaqData[];
  hostName: string | null;
  whatsappHref: string | null;
}) {
  if (faqs.length === 0) return null;

  return (
    <section
      id="perguntas"
      aria-labelledby="titulo-perguntas"
      className="scroll-mt-4 pt-14 lg:pt-[88px]"
    >
      <SiteContainer className="flex flex-col gap-5 lg:flex-row lg:flex-wrap lg:items-start lg:gap-14">
        <div className="contents lg:flex lg:flex-[1_1_340px] lg:flex-col lg:gap-4">
          <div className="order-0 flex flex-col gap-1.5 lg:gap-4">
            <Eyebrow>Dúvidas</Eyebrow>
            <SectionTitle id="titulo-perguntas">Perguntas frequentes</SectionTitle>
            <p className="text-site-ink-soft m-0 hidden lg:block">
              Não achou o que procurava? {hostName ? `A ${hostName}` : "A gente"} responde pelo
              WhatsApp.
            </p>
          </div>
          {whatsappHref ? (
            <a
              href={whatsappHref}
              {...external}
              className={cn(
                pill.base,
                pill.outline,
                "order-2 h-[50px] w-full px-[22px] lg:order-none lg:w-auto lg:self-start",
              )}
            >
              <WhatsappIcon />
              Perguntar no WhatsApp
            </a>
          ) : null}
        </div>
        <div className="border-site-line order-1 border-t lg:flex-[2_1_560px]">
          {faqs.map((faq, index) => (
            <details
              key={faq.question}
              open={index === 0}
              className="group border-site-line border-b"
            >
              <summary className="group/pergunta focus-visible:outline-site-sea flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-[16px] font-semibold lg:min-h-16 lg:py-4 lg:text-[18px] [&::-webkit-details-marker]:hidden">
                <span className="group-hover/pergunta:text-site-sea transition-colors duration-200">
                  {faq.question}
                </span>
                {/* "+" que gira e vira "−" ao abrir: o traço vertical encolhe até sumir. */}
                <span
                  aria-hidden="true"
                  className="border-site-line text-site-clay group-hover/pergunta:border-site-clay relative flex size-[30px] shrink-0 items-center justify-center rounded-full border transition-[border-color,transform] duration-300 ease-(--ease-out-soft) group-open:rotate-180 lg:size-8"
                >
                  <span className="absolute h-[1.5px] w-3 rounded-full bg-current" />
                  <span className="absolute h-3 w-[1.5px] rounded-full bg-current transition-transform duration-300 ease-(--ease-out-soft) group-open:scale-y-0" />
                </span>
              </summary>
              <p className="text-site-ink-soft motion-safe:animate-expand m-0 pr-4 pb-5 text-[15px] lg:pr-12 lg:text-[17px]">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </SiteContainer>
    </section>
  );
}
