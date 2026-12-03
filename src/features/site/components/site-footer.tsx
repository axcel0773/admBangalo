import { Instagram } from "lucide-react";

import { instagramHandle } from "../domain/instagram";
import { external } from "./site-ui";

/**
 * Rodapé: nome e endereço, sem telefone. O espaço extra para a barra fixa do celular
 * vem da própria barra (MobileBookingBar), só quando ela está na tela.
 */
export function SiteFooter({
  businessName,
  addressLine,
  instagramUrl,
}: {
  businessName: string;
  addressLine: string | null;
  instagramUrl: string | null;
}) {
  const handle = instagramHandle(instagramUrl);
  // Endereço curto: sem o CEP no fim.
  const shortAddress = addressLine?.replace(/,\s*\d{5}-?\d{3}\s*$/, "");

  return (
    <footer className="border-site-line mt-10 border-t lg:mt-0">
      <div className="text-site-muted mx-auto flex w-full max-w-[1240px] flex-col gap-1 px-5 pt-6 pb-8 text-[13px] lg:flex-row lg:flex-wrap lg:justify-between lg:gap-4 lg:px-10 lg:pt-8 lg:pb-11 lg:text-[14px]">
        <span className="font-display text-site-ink text-[18px] lg:text-[20px]">
          {businessName}
        </span>
        <span>{[shortAddress, "Reservas pelo WhatsApp"].filter(Boolean).join(" · ")}</span>
        {instagramUrl && handle ? (
          // Celular: ícone e @usuario. Computador: só o botão redondo de 44 px.
          <a
            href={instagramUrl}
            {...external}
            aria-label={`Instagram: @${handle}`}
            className="text-site-ink hover:text-site-sea focus-visible:outline-site-sea lg:border-site-line lg:hover:border-site-sea flex min-h-11 items-center gap-2 no-underline transition-colors duration-200 lg:size-11 lg:justify-center lg:rounded-full lg:border"
          >
            <Instagram className="size-5" strokeWidth={1.8} aria-hidden="true" />
            <span className="lg:hidden">@{handle}</span>
          </a>
        ) : null}
      </div>
    </footer>
  );
}
