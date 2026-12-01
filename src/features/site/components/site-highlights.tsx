import { House, MessageCircle, Waves, type LucideIcon } from "lucide-react";

import { maxGuestsOf, seafrontChalet } from "../domain/labels";
import type { SiteChalet } from "../domain/types";
import { shortChaletName } from "../domain/whatsapp";

interface Highlight {
  icon: LucideIcon;
  title: string;
  text: string;
}

function highlightsFor(chalets: SiteChalet[]): Highlight[] {
  const seafront = seafrontChalet(chalets);
  const guests = maxGuestsOf(chalets);
  return [
    // Só promete o mar quando algum bangalô diz isso na frase curta ou nos destaques.
    seafront
      ? {
          icon: Waves,
          title: "De frente para o mar",
          text: `O ${shortChaletName(seafront.name)} fica na Parte Italiana de Guaratiba, num condomínio com piscina e área comum.`,
        }
      : {
          icon: Waves,
          title: "Pertinho da praia",
          text: "Em Guaratiba, Prado, no sul da Bahia, com tempo para descansar.",
        },
    {
      icon: House,
      title: "Espaço para a família",
      text: `Até ${guests} pessoas, com quarto, mezanino, ar-condicionado e cozinha completa.`,
    },
    {
      icon: MessageCircle,
      title: "Reserva direta",
      text: "Sem taxa de plataforma. Você fala direto com a dona pelo WhatsApp.",
    },
  ];
}

export function SiteHighlights({ chalets }: { chalets: SiteChalet[] }) {
  return (
    <section
      aria-label="Destaques"
      className="mx-auto w-full max-w-[1240px] px-5 pt-10 lg:px-10 lg:pt-[72px] lg:pb-6"
    >
      <ul className="m-0 grid list-none gap-[18px] p-0 lg:grid-cols-3 lg:gap-8">
        {highlightsFor(chalets).map(({ icon: Icon, title, text }) => (
          <li
            key={title}
            className="border-site-line flex items-start gap-3.5 border-t pt-4 lg:flex-col lg:gap-2 lg:pt-5"
          >
            <Icon
              className="text-site-sea size-[26px] shrink-0 lg:size-7"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <div className="flex flex-col lg:gap-2">
              <span className="font-display text-[20px] lg:text-[22px]">{title}</span>
              <span className="text-site-ink-soft text-[15px] lg:text-[16px]">{text}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
