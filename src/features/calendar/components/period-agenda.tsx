import Link from "next/link";

import { paths } from "@/components/layout/navigation";
import { CardSection } from "@/components/ui/card";
import { addDays, formatShortDate, type IsoDate } from "@/lib/dates";
import { pluralize } from "@/lib/format";

import type { CalendarChalet, PeriodFree, PeriodMove } from "../domain";

const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });
const dayLabel = (date: IsoDate) => `${weekday.format(new Date(`${date}T00:00:00Z`)).replace(".", "")} ${formatShortDate(date)}`;
const shortName = (name: string) => name.replace(/^(Chalé|Bangalô)\s+/i, "");

function rangeLabel(range: { from: IsoDate; to: IsoDate }): string {
  const last = addDays(range.to, -1);
  return range.from === last ? formatShortDate(range.from) : `${formatShortDate(range.from)} a ${formatShortDate(last)}`;
}

function Moves({
  moves,
  chalets,
  kind,
}: {
  moves: PeriodMove[];
  chalets: Map<string, CalendarChalet>;
  kind: "in" | "out";
}) {
  if (moves.length === 0) {
    return <p className="py-2 text-sm text-ink-muted">{kind === "in" ? "Nenhuma entrada nestas 2 semanas." : "Nenhuma saída nestas 2 semanas."}</p>;
  }
  return (
    <ul className="divide-y divide-line">
      {moves.map((move) => {
        const chalet = chalets.get(move.chaletId);
        return (
          <li key={`${move.reservationId}-${kind}`}>
            <Link
              href={paths.reservation(move.reservationId)}
              className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-subtle"
            >
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: kind === "out" ? "var(--color-checkout)" : (chalet?.color ?? "var(--color-primary)") }}
              />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{move.guestName}</span>
                <span className="block text-xs text-ink-muted">
                  {dayLabel(move.date)} · {chalet ? shortName(chalet.name) : ""} ·{" "}
                  {kind === "in" ? pluralize(move.nights, "noite", "noites") : "arrumação"}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Computador: entradas, saídas e noites livres das 2 semanas mostradas na grade. */
export function PeriodAgenda({
  arrivals,
  departures,
  free,
  chalets,
}: {
  arrivals: PeriodMove[];
  departures: PeriodMove[];
  free: PeriodFree[];
  chalets: CalendarChalet[];
}) {
  const byId = new Map(chalets.map((chalet) => [chalet.id, chalet]));
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <CardSection title="Entradas" titleId="period-arrivals">
        <Moves moves={arrivals} chalets={byId} kind="in" />
      </CardSection>
      <CardSection title="Saídas" titleId="period-departures">
        <Moves moves={departures} chalets={byId} kind="out" />
      </CardSection>
      <CardSection title="Noites livres" titleId="period-free">
        <ul className="divide-y divide-line">
          {free.map((row) => {
            const chalet = byId.get(row.chaletId);
            return (
              <li key={row.chaletId} className="flex items-start gap-3 py-2.5">
                <span aria-hidden="true" className="mt-1.5 size-2.5 shrink-0 rounded-full bg-line-strong" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    {chalet ? shortName(chalet.name) : ""} · {pluralize(row.nights, "noite livre", "noites livres")}
                  </span>
                  <span className="block text-xs text-ink-muted">
                    {row.ranges.length === 0 ? "Tudo ocupado nestas 2 semanas." : row.ranges.map(rangeLabel).join(" · ")}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </CardSection>
    </div>
  );
}
