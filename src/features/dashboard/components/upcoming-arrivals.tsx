import Link from "next/link";

import { routes } from "@/components/layout/navigation";
import { Avatar } from "@/components/ui/avatar";
import { CardSection } from "@/components/ui/card";
import { Money } from "@/components/ui/money";
import { PaymentStatusBadge } from "@/features/reservations/components/payment-status-badge";
import { formatStayRange } from "@/lib/dates";
import { pluralize } from "@/lib/format";

import type { UpcomingArrival } from "../domain/types";

/** Lista no celular; em telas largas as colunas se alinham como tabela. */
export function UpcomingArrivals({ arrivals }: { arrivals: UpcomingArrival[] }) {
  return (
    <CardSection title="Próximas chegadas" titleId="upcoming-title">
      {arrivals.length === 0 ? (
        <p className="py-4 text-sm text-ink-muted">Nenhuma reserva futura.</p>
      ) : (
        <ul className="divide-y divide-line">
          {arrivals.map((arrival) => (
            <li key={arrival.reservationId}>
              <Link
                href={`${routes.reservations}/${arrival.reservationId}`}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl py-3 text-ink transition-colors hover:bg-subtle lg:grid-cols-[auto_minmax(8rem,1.6fr)_minmax(4.5rem,0.7fr)_minmax(7.5rem,1fr)_auto] lg:gap-x-4 lg:px-2"
              >
                <Avatar name={arrival.guestName} size="sm" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{arrival.guestName}</span>
                  <span className="block text-xs text-ink-muted lg:hidden">
                    {arrival.chaletName} · {formatStayRange(arrival.checkIn, arrival.checkOut)}
                  </span>
                </span>
                <span className="hidden truncate text-sm lg:block">{arrival.chaletName.replace(/^Bangalô\s+/i, "")}</span>
                <span className="hidden text-sm lg:block">
                  {formatStayRange(arrival.checkIn, arrival.checkOut)}
                  <span className="block text-xs text-ink-muted">{pluralize(arrival.nights, "noite", "noites")}</span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <Money value={arrival.total} className="hidden text-sm font-semibold lg:block" />
                  <PaymentStatusBadge status={arrival.paymentStatus} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </CardSection>
  );
}
