import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";

import { routes } from "@/components/layout/navigation";
import { CardSection } from "@/components/ui/card";
import { Money } from "@/components/ui/money";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/cn";
import type { IsoDate } from "@/lib/dates";
import { formatCurrency, formatCurrencyRounded, formatPercent, pluralize } from "@/lib/format";

import { monthParam } from "../domain";
import { bestMonth, reportTableRows, type ReportMonthRow, type YearReport } from "../reports";

const ratio = (part: number, whole: number) => (whole > 0 ? part / whole : 0);

/** "8 de 62 noites (2 bangalôs × 31)": mostra de onde vem o total de noites. */
function nightsText(sold: number, available: number, chalets: number): string {
  const days = chalets > 0 ? Math.round(available / chalets) : 0;
  return `${sold} de ${available.toLocaleString("pt-BR")} noites (${pluralize(chalets, "bangalô", "bangalôs")} × ${days})`;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Relatório do ano. Celular: uma coluna, como antes. Computador: números no alto, gráfico e tabela. */
export function YearReportView({ report, currentMonth }: { report: YearReport; currentMonth: IsoDate }) {
  const { totals } = report;
  const best = bestMonth(report);

  return (
    <>
      {/* Celular e tablet: resumo em três números */}
      <CardSection title={`Resumo de ${report.year}`} titleId="report-summary" className="lg:hidden">
        <dl className="grid grid-cols-3 gap-2 text-center md:gap-3">
          <div>
            <dt className="text-xs text-ink-muted">Ocupação</dt>
            <dd className="font-display text-lg font-semibold tabular-nums md:text-xl">{formatPercent(totals.occupancy)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Diária média</dt>
            <dd className="font-display text-lg font-semibold tabular-nums md:text-xl">
              <Money value={totals.averageRate} whole />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Hospedagem</dt>
            <dd className="font-display text-lg font-semibold tabular-nums md:text-xl">
              <Money value={totals.revenue} whole />
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-center text-xs text-ink-muted">
          {nightsText(totals.nightsSold, totals.nightsAvailable, report.chaletCount)}
        </p>
      </CardSection>

      {/* Computador: quatro números grandes */}
      <section aria-label={`Resumo de ${report.year}`} className="hidden grid-cols-4 gap-4 lg:grid">
        <Kpi label="Hospedagem no ano" value={formatCurrencyRounded(totals.revenue)} hint={pluralize(report.reservations, "reserva", "reservas")} />
        <Kpi
          label="Ocupação"
          value={formatPercent(totals.occupancy)}
          hint={nightsText(totals.nightsSold, totals.nightsAvailable, report.chaletCount)}
        />
        <Kpi label="Diária média" value={formatCurrencyRounded(totals.averageRate)} hint="por noite vendida" />
        <Kpi
          label="Melhor mês"
          value={best ? capitalize(best.name) : "—"}
          hint={best ? `${formatCurrencyRounded(best.revenue)} · ${formatPercent(best.occupancy)} ocupado` : "sem reservas no ano"}
        />
      </section>

      <div className="flex flex-col gap-4 md:gap-6 lg:grid lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-4 md:gap-6">
          <MonthChart months={report.months} currentMonth={currentMonth} />
          <MonthList months={report.months} chalets={report.chaletCount} />
        </div>

        <div className="flex flex-col gap-4 md:gap-6">
          {report.sources.length > 0 ? (
            <CardSection title="De onde vêm as reservas" titleId="report-sources">
              <ul className="divide-y divide-line">
                {report.sources.map((row) => (
                  <li key={row.source} className="flex flex-col gap-1.5 py-2.5 text-sm">
                    <span className="flex items-center justify-between gap-3">
                      <span>
                        <span className="font-semibold">{row.label}</span>
                        <span className="text-ink-muted">
                          {" · "}
                          {row.reservations > 0
                            ? pluralize(row.reservations, "reserva", "reservas")
                            : "noites de reservas do ano anterior"}
                        </span>
                      </span>
                      <Money value={row.revenue} className="font-semibold" />
                    </span>
                    <ProgressBar value={ratio(row.revenue, totals.revenue)} label={`Parte de ${row.label} na hospedagem`} />
                    <span className="text-xs text-ink-muted">{formatPercent(ratio(row.revenue, totals.revenue))} da hospedagem</span>
                  </li>
                ))}
              </ul>
            </CardSection>
          ) : null}

          {report.chalets.length > 0 ? (
            <CardSection title="Por bangalô" titleId="report-chalets">
              <ul className="flex flex-col gap-4">
                {report.chalets.map((row) => (
                  <li
                    key={row.name}
                    className="flex flex-col gap-1.5"
                    style={{ "--chalet": row.color ?? "var(--color-primary)" } as CSSProperties}
                  >
                    <span className="flex items-center gap-2 text-sm">
                      <span aria-hidden="true" className="size-3 shrink-0 rounded bg-[var(--chalet)]" />
                      <span className="min-w-0 flex-1 truncate font-semibold">{row.name}</span>
                      <Money value={row.revenue} className="font-semibold" />
                    </span>
                    <ProgressBar
                      value={ratio(row.revenue, totals.revenue)}
                      label={`Parte de ${row.name} na hospedagem`}
                      barClassName="bg-[var(--chalet)]"
                    />
                    <span className="text-xs text-ink-muted">
                      {formatPercent(ratio(row.revenue, totals.revenue))} da hospedagem ·{" "}
                      {pluralize(row.nightsSold, "noite", "noites")} · {formatPercent(row.occupancy)} do ano ocupado
                    </span>
                  </li>
                ))}
              </ul>
            </CardSection>
          ) : null}
        </div>
      </div>

      <MonthTable report={report} currentMonth={currentMonth} />
    </>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-card bg-surface p-5 shadow-card">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 font-display text-[28px] leading-tight font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-ink-muted">{hint}</p>
    </div>
  );
}

/** Computador: barras da hospedagem de cada mês. */
function MonthChart({ months, currentMonth }: { months: ReportMonthRow[]; currentMonth: IsoDate }) {
  const max = Math.max(...months.map((row) => row.revenue), 1);
  return (
    <CardSection title="Hospedagem mês a mês" titleId="report-chart" className="hidden lg:block">
      <div aria-hidden="true" className="grid h-52 grid-cols-12 items-end gap-3 border-b border-line">
        {months.map((row) => (
          <div key={row.month} className="flex h-full flex-col items-center justify-end gap-1.5" title={`${row.name}: ${formatCurrency(row.revenue)}`}>
            {row.revenue > 0 ? (
              <span className="text-[11px] font-bold whitespace-nowrap text-ink-soft tabular-nums">{formatCurrencyRounded(row.revenue)}</span>
            ) : null}
            <span
              className={cn("w-full max-w-9 rounded-t-lg", row.revenue > 0 ? "bg-primary" : "bg-line-strong")}
              style={{ height: row.revenue > 0 ? `${Math.max((row.revenue / max) * 80, 3)}%` : "3px" }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-2 grid grid-cols-12 gap-3 text-center text-xs text-ink-muted">
        {months.map((row) => (
          <span key={row.month} className={cn(row.month === currentMonth && "font-bold text-ink")}>
            {row.label}
          </span>
        ))}
      </div>
    </CardSection>
  );
}

/** Celular e tablet: lista de meses (como antes). */
function MonthList({ months, chalets }: { months: ReportMonthRow[]; chalets: number }) {
  return (
    <CardSection title="Mês a mês" titleId="report-months" className="lg:hidden">
      <ul className="divide-y divide-line">
        {months.map((row) => (
          <li key={row.month} className="flex flex-col gap-1.5 py-3">
            <span className="flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold capitalize">{row.label}</span>
              <Money value={row.revenue} className="font-semibold" />
            </span>
            <ProgressBar value={row.occupancy} label={`Ocupação em ${row.name}`} />
            <span className="text-xs text-ink-muted">
              {formatPercent(row.occupancy)} ocupado · {nightsText(row.nightsSold, row.nightsAvailable, chalets)}
              {row.nightsSold > 0 ? " · diária média " : ""}
              {row.nightsSold > 0 ? <Money value={row.averageRate} /> : null}
            </span>
          </li>
        ))}
      </ul>
    </CardSection>
  );
}

const th = "px-5 py-3 text-right text-[11px] font-bold tracking-wide whitespace-nowrap text-ink-muted uppercase";
const td = "px-5 py-4 text-right align-middle whitespace-nowrap";

/** Computador: tabela larga dos meses, com os meses vazios agrupados. */
function MonthTable({ report, currentMonth }: { report: YearReport; currentMonth: IsoDate }) {
  const { totals } = report;
  const rows = reportTableRows(report.months, currentMonth);

  return (
    <CardSection title="Mês a mês" titleId="report-table" className="hidden lg:block">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className={cn(th, "text-left")}>Mês</th>
            <th scope="col" className={th}>Ocupação</th>
            <th scope="col" className={th}>Por bangalô</th>
            <th scope="col" className={th}>Diária média</th>
            <th scope="col" className={th}>Hospedagem</th>
            <th scope="col" className={th}>
              <span className="sr-only">Abrir o mês</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) =>
            item.kind === "gap" ? (
              <tr key={item.from.month} className="border-b border-line">
                <td colSpan={6} className="px-5 py-4 text-ink-muted">
                  {capitalize(item.from.name)} a {item.to.name} · sem reservas
                </td>
              </tr>
            ) : (
              <MonthRow
                key={item.row.month}
                row={item.row}
                chalets={report.chaletCount}
                yearRevenue={totals.revenue}
                current={item.row.month === currentMonth}
                upcoming={item.row.month > currentMonth && item.row.nightsSold > 0}
              />
            ),
          )}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-line-strong bg-subtle font-bold">
            <th scope="row" className="px-5 py-4 text-left">
              Total de {report.year}
            </th>
            <td className={td}>
              {formatPercent(totals.occupancy)} · {totals.nightsSold} de {totals.nightsAvailable.toLocaleString("pt-BR")} noites
              <span className="block text-xs font-medium text-ink-muted">
                ({pluralize(report.chaletCount, "bangalô", "bangalôs")} ×{" "}
                {report.chaletCount > 0 ? Math.round(totals.nightsAvailable / report.chaletCount) : 0})
              </span>
            </td>
            <td className={td}>{pluralize(report.chalets.filter((row) => row.nightsSold > 0).length, "bangalô", "bangalôs")}</td>
            <td className={td}>{totals.nightsSold > 0 ? formatCurrency(totals.averageRate) : "—"}</td>
            <td className={td}>{formatCurrency(totals.revenue)}</td>
            <td className={td} />
          </tr>
        </tfoot>
      </table>
    </CardSection>
  );
}

function MonthRow({
  row,
  chalets,
  yearRevenue,
  current,
  upcoming,
}: {
  row: ReportMonthRow;
  chalets: number;
  yearRevenue: number;
  current: boolean;
  upcoming: boolean;
}) {
  const sold = row.nightsSold > 0;
  return (
    <tr className={cn("border-b border-line", sold && "transition-colors hover:bg-subtle")}>
      <th scope="row" className="px-5 py-4 text-left align-middle font-normal">
        <span className="block text-base font-semibold capitalize">{row.name}</span>
        {current ? (
          <span className="mt-1 inline-flex rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-ink">este mês</span>
        ) : upcoming ? (
          <span className="mt-1 inline-flex rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent-ink">reservado</span>
        ) : null}
      </th>
      <td className={td}>
        <span className={cn("block font-bold", !sold && "text-ink-muted")}>{formatPercent(row.occupancy)}</span>
        <ProgressBar value={row.occupancy} label={`Ocupação em ${row.name}`} className="my-1.5 ml-auto w-44" />
        <span className="block text-xs text-ink-muted">{nightsText(row.nightsSold, row.nightsAvailable, chalets)}</span>
      </td>
      <td className={td}>
        {sold ? (
          <ul className="flex flex-col items-end gap-1.5">
            {row.byChalet.map((chalet) => (
              <li key={chalet.name} className="flex items-center gap-2">
                <span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ backgroundColor: chalet.color ?? "var(--color-primary)" }} />
                {chalet.name.replace(/^Bangalô\s+/i, "")} · {pluralize(chalet.nights, "noite", "noites")}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-ink-muted">—</span>
        )}
      </td>
      <td className={td}>
        {sold ? (
          <>
            <span className="block font-semibold">{formatCurrency(row.averageRate)}</span>
            <span className="block text-xs text-ink-muted">por noite</span>
          </>
        ) : (
          <span className="text-ink-muted">—</span>
        )}
      </td>
      <td className={td}>
        <span className={cn("block text-[15px] font-bold", !sold && "text-ink-muted")}>{formatCurrency(row.revenue)}</span>
        {sold ? <span className="block text-xs text-ink-muted">{formatPercent(ratio(row.revenue, yearRevenue))} do ano</span> : null}
      </td>
      <td className={td}>
        {sold ? (
          <Link
            href={`${routes.finance}?mes=${monthParam(row.month)}`}
            className="inline-flex items-center gap-0.5 rounded-lg px-2 py-1 font-bold text-primary-ink hover:bg-primary-soft"
          >
            Ver mês
            <ChevronRight className="size-4" aria-hidden="true" />
            <span className="sr-only"> de {row.name}</span>
          </Link>
        ) : null}
      </td>
    </tr>
  );
}
