import { SectionTitle, SiteContainer } from "./site-ui";

const STEPS = [
  {
    title: "Escolha as datas",
    text: "Veja no calendário quais dias estão livres em cada bangalô.",
  },
  {
    title: "Chame no WhatsApp",
    text: "A mensagem já vai pronta, com o bangalô, as datas e o número de pessoas.",
  },
  {
    title: "Confirme com o sinal",
    text: "Você recebe o orçamento com a chave Pix. Com o sinal pago, a data é sua.",
  },
];

export function HowToBook() {
  return (
    <section id="como" aria-labelledby="titulo-como" className="pt-14 lg:pt-[88px] lg:pb-6">
      <SiteContainer className="flex flex-col gap-[22px] lg:gap-9">
        <SectionTitle id="titulo-como">Reservar é simples</SectionTitle>
        <ol className="m-0 flex list-none flex-col gap-[22px] p-0 lg:grid lg:grid-cols-3 lg:gap-8">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-4 lg:flex-col lg:gap-2.5">
              <span
                aria-hidden="true"
                className="font-display text-site-clay w-7 shrink-0 text-[40px] leading-none lg:w-auto lg:text-[56px]"
              >
                {index + 1}
              </span>
              <div className="flex flex-col lg:gap-2.5">
                <span className="font-semibold lg:text-[20px]">{step.title}</span>
                <span className="text-site-ink-soft text-[15px] lg:text-[17px]">{step.text}</span>
              </div>
            </li>
          ))}
        </ol>
      </SiteContainer>
    </section>
  );
}
