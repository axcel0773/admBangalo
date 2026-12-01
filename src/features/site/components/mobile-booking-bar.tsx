"use client";

import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/dates";
import { formatCurrencyRounded } from "@/lib/format";

import { shortChaletName } from "../domain/whatsapp";
import { useBooking } from "./booking-state";
import { external, pill, WhatsappIcon } from "./site-ui";

/**
 * Só no celular: barra fixa no rodapé com a estadia montada e o "Pedir orçamento".
 * Aparece só com entrada E saída escolhidas (há estimativa); limpar as datas ou trocar de
 * bangalô a tira da tela. Antes disso, o WhatsApp fica no cartão do resumo e na faixa final.
 */
export function MobileBookingBar() {
  const { chalet, state, estimate, whatsappHref } = useBooking();

  if (!estimate || !state.checkIn || !state.checkOut || !whatsappHref) return null;

  return (
    <>
      {/* Espaço no fim da página para a barra não cobrir o rodapé (só existe com a barra). */}
      <div
        aria-hidden="true"
        className="h-[calc(4rem+max(1rem,env(safe-area-inset-bottom)))] lg:hidden"
      />
      <aside
        aria-label="Barra de reserva"
        className="border-site-line/60 bg-site-paper motion-safe:animate-slide-up fixed inset-x-0 bottom-0 z-20 border-t shadow-[0_-10px_30px_rgb(30_42_46/0.12)] lg:hidden"
      >
        <div className="pb-safe flex items-center gap-3 px-4 pt-3">
          <div aria-live="polite" className="flex min-w-0 flex-1 flex-col">
            <span className="text-site-muted truncate text-[12px]">
              {shortChaletName(chalet.name)} · {formatShortDate(state.checkIn)} a{" "}
              {formatShortDate(state.checkOut)}
            </span>
            {/* "Estimativa" pequena para o valor caber inteiro ao lado do botão. */}
            <span className="truncate font-semibold">
              <span className="text-site-muted text-[13px] font-normal">Estimativa </span>
              {formatCurrencyRounded(estimate.total)}
            </span>
          </div>
          <a
            href={whatsappHref}
            {...external}
            className={cn(
              pill.base,
              pill.whatsapp,
              "h-[50px] shrink-0 gap-2 px-[18px] whitespace-nowrap",
            )}
          >
            <WhatsappIcon className="size-[18px]" />
            Pedir orçamento
          </a>
        </div>
      </aside>
    </>
  );
}
