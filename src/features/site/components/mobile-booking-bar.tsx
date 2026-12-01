"use client";

import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/dates";
import { formatCurrencyRounded } from "@/lib/format";

import { shortChaletName } from "../domain/whatsapp";
import { useBooking } from "./booking-state";
import { external, pill, WhatsappIcon } from "./site-ui";

/** Só no celular: barra fixa no rodapé com a escolha atual e o "Pedir orçamento". */
export function MobileBookingBar() {
  const { chalet, state, estimate, fromPrice, whatsappHref } = useBooking();
  const short = shortChaletName(chalet.name);

  const [top, bottom] =
    estimate && state.checkIn && state.checkOut
      ? [
          `${short} · ${formatShortDate(state.checkIn)} a ${formatShortDate(state.checkOut)}`,
          `Estimativa ${formatCurrencyRounded(estimate.total)}`,
        ]
      : [chalet.name, `a partir de ${formatCurrencyRounded(fromPrice)}/noite`];

  return (
    <div className="border-site-line/60 bg-site-paper fixed inset-x-0 bottom-0 z-20 border-t lg:hidden">
      <div className="pb-safe flex items-center gap-3 px-4 pt-3">
        <div aria-live="polite" className="flex min-w-0 flex-1 flex-col">
          <span className="text-site-muted truncate text-[12px]">{top}</span>
          <span className="truncate font-semibold">{bottom}</span>
        </div>
        {whatsappHref ? (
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
        ) : (
          <span className="text-[14px] font-semibold">Contato em breve</span>
        )}
      </div>
    </div>
  );
}
