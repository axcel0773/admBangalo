import { CalendarPlus, NotebookTabs } from "lucide-react";
import type { ReactNode } from "react";

import { paths, routes } from "@/components/layout/navigation";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ChaletTag, DataTable, RowLink, rowClass, Td, Th } from "@/components/ui/data-table";
import { ListCard, ListRow } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { formatStayRange } from "@/lib/dates";
import { formatCurrency, pluralize } from "@/lib/format";

import type { ReservationListItem } from "../data/reservations.repository";
import { PaymentStatusBadge } from "./payment-status-badge";
import { ReservationStatusBadge } from "./reservation-status-badge";

interface ReservationListProps {
  reservations: ReservationListItem[];
  /** Cor de cada bangalô, pelo id (tabela do computador). */
  chaletColors?: Record<string, string>;
}

export function ReservationList({ reservations, chaletColors = {} }: ReservationListProps) {
  if (reservations.length === 0) {
    return (
      <EmptyState
        icon={<NotebookTabs />}
        title="Nenhuma reserva aqui"
        description="Quando houver reservas neste filtro, elas aparecem nesta lista."
        action={
          <ButtonLink href={routes.newReservation}>
            <CalendarPlus aria-hidden="true" />
            Nova reserva
          </ButtonLink>
        }
      />
    );
  }

  return (
    <>
    <ListCard className="lg:hidden">
      {reservations.map((reservation) => (
        <ListRow
          key={reservation.reservation_id}
          href={paths.reservation(reservation.reservation_id)}
          leading={<Avatar name={reservation.main_guest_name} />}
          title={reservation.main_guest_name}
          subtitle={[
            reservation.chalet_name,
            `${formatStayRange(reservation.check_in, reservation.check_out)} · ${pluralize(reservation.nights, "noite", "noites")}`,
            pluralize(reservation.guests_count, "pessoa", "pessoas"),
            formatCurrency(reservation.grand_total),
          ].join(" · ")}
          trailing={
            <span className="flex flex-col items-end gap-1">
              <ReservationStatusBadge status={reservation.status} />
              {reservation.status !== "cancelled" ? <PaymentStatusBadge status={reservation.payment_status} /> : null}
            </span>
          }
        />
      ))}
    </ListCard>

    {/* Computador: uma coluna para cada informação. */}
    <DataTable label="Reservas" className="hidden lg:block">
      <thead>
        <tr>
          <Th>Hóspede</Th>
          <Th>Bangalô</Th>
          <Th>Entrada → saída</Th>
          <Th numeric>Noites</Th>
          <Th numeric>Pessoas</Th>
          <Th numeric>Total</Th>
          <Th>Situação</Th>
        </tr>
      </thead>
      <tbody>
        {reservations.map((reservation) => (
          <tr key={reservation.reservation_id} className={rowClass}>
            <Td>
              <span className="flex items-center gap-3">
                <Avatar name={reservation.main_guest_name} size="sm" />
                <RowLink href={paths.reservation(reservation.reservation_id)}>
                  <span className="font-semibold">{reservation.main_guest_name}</span>
                </RowLink>
              </span>
            </Td>
            <Td>
              <ChaletTag name={reservation.chalet_name} color={chaletColors[reservation.chalet_id]} />
            </Td>
            <Td className="whitespace-nowrap">{formatStayRange(reservation.check_in, reservation.check_out)}</Td>
            <Td numeric>{reservation.nights}</Td>
            <Td numeric>{reservation.guests_count}</Td>
            <Td numeric>
              <Money value={reservation.grand_total} className="font-semibold whitespace-nowrap" />
              {reservation.status !== "cancelled" && reservation.balance_due > 0 && reservation.payment_status !== "unpaid" ? (
                <span className="block text-xs whitespace-nowrap text-ink-muted">falta {formatCurrency(reservation.balance_due)}</span>
              ) : null}
            </Td>
            <Td>
              <span className="flex flex-wrap items-center gap-1.5">
                <ReservationStatusBadge status={reservation.status} />
                {reservation.status !== "cancelled" ? <PaymentStatusBadge status={reservation.payment_status} /> : null}
              </span>
            </Td>
          </tr>
        ))}
      </tbody>
    </DataTable>
    </>
  );
}

/** Computador: resumo do que está na lista (ao lado da tabela). */
export function ReservationListSummary({ reservations }: { reservations: ReservationListItem[] }) {
  const active = reservations.filter((reservation) => reservation.status !== "cancelled");
  const nights = active.reduce((sum, reservation) => sum + reservation.nights, 0);
  const total = active.reduce((sum, reservation) => sum + reservation.grand_total, 0);
  const due = active.reduce((sum, reservation) => sum + Math.max(reservation.balance_due, 0), 0);
  const unpaid = active.filter((reservation) => reservation.payment_status === "unpaid").length;
  const rows: [string, ReactNode, string?][] = [
    ["Reservas", reservations.length],
    ["Noites", nights],
    ["Total", <Money key="t" value={total} whole />],
    ["Falta receber", <Money key="d" value={due} whole />, due > 0 ? "text-accent-ink" : undefined],
    ["Não pagas", unpaid, unpaid > 0 ? "text-danger-ink" : undefined],
  ];
  return (
    <section aria-labelledby="list-summary" className="rounded-card bg-surface p-5 shadow-card">
      <h2 id="list-summary" className="mb-2 font-display text-lg font-semibold">
        Nesta lista
      </h2>
      <dl className="divide-y divide-line text-sm">
        {rows.map(([label, value, tone]) => (
          <div key={label} className="flex items-center justify-between py-2.5">
            <dt className="text-ink-muted">{label}</dt>
            <dd className={`font-bold tabular-nums ${tone ?? ""}`}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
