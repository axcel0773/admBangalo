import { MapPin } from "lucide-react";

import { cn } from "@/lib/cn";

import { checkInLabel, checkOutLabel, maxGuestsOf } from "../domain/labels";
import type { SiteChalet } from "../domain/types";
import { mapsEmbedUrl, mapsLinkUrl } from "../domain/whatsapp";
import { MapsEmbed } from "./maps-embed";
import { Eyebrow, external, pill, SiteContainer } from "./site-ui";

interface SiteLocationProps {
  businessName: string;
  addressLine: string | null;
  mapsQuery: string | null;
  chalets: SiteChalet[];
}

/** Onde estamos: mapa, endereço (sem telefone) e as regras da estadia. */
export function SiteLocation({ businessName, addressLine, mapsQuery, chalets }: SiteLocationProps) {
  const facts = [
    { label: "Entrada", value: checkInLabel(chalets) },
    { label: "Saída", value: checkOutLabel(chalets) },
    { label: "Capacidade", value: `até ${maxGuestsOf(chalets)} pessoas` },
    { label: "Pagamento", value: "Pix, sinal + saldo" },
  ];

  return (
    <section id="local" aria-labelledby="titulo-local" className="pt-14 lg:pt-[88px] lg:pb-6">
      <SiteContainer className="flex flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-12">
        {mapsQuery ? (
          <MapsEmbed
            src={mapsEmbedUrl(mapsQuery)}
            title={`Mapa: ${businessName}`}
            className="order-2 h-[220px] lg:order-none lg:h-auto lg:min-h-[360px] lg:flex-[1_1_520px]"
          />
        ) : null}
        <div className="contents lg:flex lg:flex-[1_1_380px] lg:flex-col lg:gap-5">
          <Eyebrow className="order-0">Onde estamos</Eyebrow>
          <h2
            id="titulo-local"
            className="font-display order-1 m-0 text-[36px] leading-[1.05] font-normal lg:text-[44px]"
          >
            Guaratiba, <span className="whitespace-nowrap">Prado – BA</span>
          </h2>
          {addressLine ? <p className="text-site-ink-soft order-3 m-0">{addressLine}</p> : null}
          <dl className="bg-site-paper order-4 m-0 grid grid-cols-2 gap-3.5 rounded-[20px] p-4 lg:gap-4 lg:rounded-none lg:bg-transparent lg:p-0">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-site-muted text-[12px] lg:text-[13px]">{fact.label}</dt>
                <dd className="m-0 font-semibold">{fact.value}</dd>
              </div>
            ))}
          </dl>
          {mapsQuery ? (
            <a
              href={mapsLinkUrl(mapsQuery)}
              {...external}
              className={cn(pill.base, pill.outline, "order-5 h-[50px] px-[22px] lg:self-start")}
            >
              <MapPin className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
              Abrir no Google Maps
            </a>
          ) : null}
        </div>
      </SiteContainer>
    </section>
  );
}
