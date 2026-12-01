import { SOURCE_LABELS, type ReservationSource } from "@/features/reservations/domain/status";
import { csvNumber, toCsv } from "@/lib/csv";
import { daysBetween, type IsoDate } from "@/lib/dates";

import { formatMonthName, formatShortMonth, nightsInMonth, shiftMonth } from "./domain";

/** Relatório anual: ocupação, diária média e origem das reservas. */

export interface ReportStay {
  reservation_id: string;
  chalet_name: string;
  check_in: IsoDate;
  check_out: IsoDate;
  nights: number;
  lodging_total: number;
  source: ReservationSource;
}

export interface ReportMonthRow {
  month: IsoDate;
  label: string;
  /** "novembro" */
  name: string;
  /** Noites vendidas de cada bangalô no mês (só os que venderam). */
  byChalet: { name: string; color: string | null; nights: number }[];
  nightsSold: number;
  nightsAvailable: number;
  /** 0–1 */
  occupancy: number;
  /** Hospedagem proporcional às noites do mês. */
  revenue: number;
  /** Diária média = receita ÷ noites vendidas. */
  averageRate: number;
}

export interface ReportSourceRow {
  source: ReservationSource;
  label: string;
  reservations: number;
  revenue: number;
}

export interface ReportChaletRow {
  name: string;
  color: string | null;
  nightsSold: number;
  occupancy: number;
  revenue: number;
}

export interface YearReport {
  year: number;
  months: ReportMonthRow[];
  totals: ReportTotals;
  sources: ReportSourceRow[];
  chalets: ReportChaletRow[];
  /** Bangalôs ativos (para a conta "2 bangalôs × 31"). */
  chaletCount: number;
  /** Reservas com check-in no ano. */
  reservations: number;
}

export type ReportTotals = Omit<ReportMonthRow, "month" | "label" | "name" | "byChalet">;

export function parseYearParam(param: string | undefined, today: IsoDate): number {
  if (param && /^\d{4}$/.test(param)) {
    const year = Number(param);
    if (year >= 2000 && year <= 2100) return year;
  }
  return Number(today.slice(0, 4));
}

const ratio = (part: number, whole: number) => (whole > 0 ? part / whole : 0);
const round2 = (value: number) => Math.round(value * 100) / 100;

function overlapNights(stay: ReportStay, from: IsoDate, to: IsoDate): number {
  const start = stay.check_in > from ? stay.check_in : from;
  const end = stay.check_out < to ? stay.check_out : to;
  return Math.max(daysBetween(start, end), 0);
}

export function buildYearReport(input: {
  year: number;
  stays: ReportStay[];
  chaletNames: string[];
  /** Cor de cada bangalô, pelo nome. */
  chaletColors?: Record<string, string>;
}): YearReport {
  const { year, stays } = input;
  const colorOf = (name: string) => input.chaletColors?.[name] ?? null;
  const chaletCount = input.chaletNames.length;
  const yearStart = `${year}-01-01`;
  const nextYear = `${year + 1}-01-01`;

  const months: ReportMonthRow[] = Array.from({ length: 12 }, (_, index) => {
    const month = shiftMonth(yearStart, index);
    const available = daysBetween(month, shiftMonth(month, 1)) * chaletCount;
    let nights = 0;
    let revenue = 0;
    const perChalet = new Map<string, number>();
    for (const stay of stays) {
      const inMonth = nightsInMonth(stay, month);
      nights += inMonth;
      revenue += stay.nights > 0 ? (stay.lodging_total * inMonth) / stay.nights : 0;
      if (inMonth > 0) perChalet.set(stay.chalet_name, (perChalet.get(stay.chalet_name) ?? 0) + inMonth);
    }
    return {
      month,
      label: formatShortMonth(month),
      name: formatMonthName(month),
      byChalet: [...perChalet]
        .map(([name, count]) => ({ name, color: colorOf(name), nights: count }))
        .sort((a, b) => b.nights - a.nights || a.name.localeCompare(b.name, "pt-BR")),
      nightsSold: nights,
      nightsAvailable: available,
      occupancy: ratio(nights, available),
      revenue: round2(revenue),
      averageRate: round2(ratio(revenue, nights)),
    };
  });

  const nightsSold = months.reduce((sum, row) => sum + row.nightsSold, 0);
  const nightsAvailable = months.reduce((sum, row) => sum + row.nightsAvailable, 0);
  const revenue = round2(months.reduce((sum, row) => sum + row.revenue, 0));

  const sourceMap = new Map<ReservationSource, ReportSourceRow>();
  for (const stay of stays) {
    // A reserva conta no ano do check-in; o valor, como no resumo e por bangalô, só pelas noites
    // dentro do ano. Assim a soma das origens fecha com a hospedagem do ano.
    const nightsInYear = overlapNights(stay, yearStart, nextYear);
    const startsInYear = stay.check_in >= yearStart && stay.check_in < nextYear;
    if (!startsInYear && nightsInYear === 0) continue;
    const row = sourceMap.get(stay.source) ?? {
      source: stay.source,
      label: SOURCE_LABELS[stay.source],
      reservations: 0,
      revenue: 0,
    };
    if (startsInYear) row.reservations += 1;
    row.revenue += stay.nights > 0 ? (stay.lodging_total * nightsInYear) / stay.nights : 0;
    sourceMap.set(stay.source, row);
  }
  for (const row of sourceMap.values()) row.revenue = round2(row.revenue);

  const daysInYear = daysBetween(yearStart, nextYear);
  const chalets = input.chaletNames.map((name): ReportChaletRow => {
    const own = stays.filter((stay) => stay.chalet_name === name);
    const nights = own.reduce((sum, stay) => sum + overlapNights(stay, yearStart, nextYear), 0);
    const chaletRevenue = own.reduce(
      (sum, stay) => sum + (stay.nights > 0 ? (stay.lodging_total * overlapNights(stay, yearStart, nextYear)) / stay.nights : 0),
      0,
    );
    return { name, color: colorOf(name), nightsSold: nights, occupancy: ratio(nights, daysInYear), revenue: round2(chaletRevenue) };
  });

  return {
    year,
    months,
    totals: {
      nightsSold,
      nightsAvailable,
      occupancy: ratio(nightsSold, nightsAvailable),
      revenue,
      averageRate: round2(ratio(revenue, nightsSold)),
    },
    sources: [...sourceMap.values()].sort((a, b) => b.reservations - a.reservations),
    chalets: chalets.sort((a, b) => b.revenue - a.revenue),
    chaletCount,
    reservations: stays.filter((stay) => stay.check_in >= yearStart && stay.check_in < nextYear).length,
  };
}

const percent = (value: number) => `${(value * 100).toFixed(1).replace(".", ",")}%`;

/** CSV do ano: uma linha por mês e uma de total. */
export function yearReportCsv(report: YearReport): string {
  const row = (label: string, data: ReportTotals) => [
    label,
    data.nightsSold,
    data.nightsAvailable,
    percent(data.occupancy),
    csvNumber(data.revenue),
    csvNumber(data.averageRate),
  ];
  return toCsv(
    ["Mês", "Noites vendidas", "Noites disponíveis", "Ocupação", "Hospedagem (R$)", "Diária média (R$)"],
    [...report.months.map((month) => row(month.label, month)), row("Total", report.totals)],
  );
}

/** Mês com mais hospedagem (null se o ano não teve nenhuma). */
export function bestMonth(report: YearReport): ReportMonthRow | null {
  return report.months.reduce<ReportMonthRow | null>(
    (best, row) => (row.revenue > 0 && (!best || row.revenue > best.revenue) ? row : best),
    null,
  );
}

/** Linhas da tabela: meses seguidos sem reserva (2 ou mais, fora o mês atual) viram uma faixa. */
export type ReportTableRow =
  | { kind: "month"; row: ReportMonthRow }
  | { kind: "gap"; from: ReportMonthRow; to: ReportMonthRow };

export function reportTableRows(months: ReportMonthRow[], currentMonth: IsoDate): ReportTableRow[] {
  const result: ReportTableRow[] = [];
  let run: ReportMonthRow[] = [];
  const flush = () => {
    if (run.length >= 2) result.push({ kind: "gap", from: run[0]!, to: run.at(-1)! });
    else for (const row of run) result.push({ kind: "month", row });
    run = [];
  };
  for (const row of months) {
    if (row.nightsSold === 0 && row.month !== currentMonth) run.push(row);
    else {
      flush();
      result.push({ kind: "month", row });
    }
  }
  flush();
  return result;
}
