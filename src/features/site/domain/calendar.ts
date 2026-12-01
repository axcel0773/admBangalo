import { addDays, daysInMonth, startOfMonth, type IsoDate } from "@/lib/dates";

/** Quantos meses dá para navegar no calendário da página, contando o atual. */
export const MONTHS_AHEAD = 12;

const DAYS_PER_WEEK = 7;

const monthTitleFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** 0 = domingo. */
function weekday(date: IsoDate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** Semanas do mês começando no domingo; null nas casas vazias. */
export function monthGrid(monthStart: IsoDate): (IsoDate | null)[][] {
  const first = startOfMonth(monthStart);
  const cells: (IsoDate | null)[] = Array.from({ length: weekday(first) }, () => null);
  const total = daysInMonth(first);
  for (let index = 0; index < total; index++) cells.push(addDays(first, index));
  while (cells.length % DAYS_PER_WEEK !== 0) cells.push(null);

  const weeks: (IsoDate | null)[][] = [];
  for (let index = 0; index < cells.length; index += DAYS_PER_WEEK) {
    weeks.push(cells.slice(index, index + DAYS_PER_WEEK));
  }
  return weeks;
}

/** "Dezembro 2026" */
export function monthTitle(monthStart: IsoDate): string {
  const text = monthTitleFormatter
    .format(new Date(`${startOfMonth(monthStart)}T00:00:00Z`))
    .replace(" de ", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Primeiro dia do mês seguinte. */
export function nextMonth(monthStart: IsoDate): IsoDate {
  const first = startOfMonth(monthStart);
  return addDays(first, daysInMonth(first));
}

/** Meses navegáveis: o atual primeiro; não dá para voltar antes dele. */
export function monthsAhead(today: IsoDate, count: number = MONTHS_AHEAD): IsoDate[] {
  const months: IsoDate[] = [];
  let month = startOfMonth(today);
  for (let index = 0; index < count; index++) {
    months.push(month);
    month = nextMonth(month);
  }
  return months;
}
