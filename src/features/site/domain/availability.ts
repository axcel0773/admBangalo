import { addDays, daysBetween, type IsoDate } from "@/lib/dates";

import type { BusyRange, DayState, StaySelection } from "./types";

/**
 * Regras do calendário da página pública. Trabalham com NOITES: a noite do dia X é
 * de X para X+1. Por isso o dia da saída de uma reserva pode ser a entrada de outra.
 */

/** Noites ocupadas de um bangalô: cada dia de startsOn até endsOn − 1. */
export function busyNights(ranges: BusyRange[], chaletId: string): Set<IsoDate> {
  const nights = new Set<IsoDate>();
  for (const range of ranges) {
    if (range.chaletId !== chaletId) continue;
    for (let day = range.startsOn; day < range.endsOn; day = addDays(day, 1)) nights.add(day);
  }
  return nights;
}

export function isNightFree(day: IsoDate, busy: Set<IsoDate>): boolean {
  return !busy.has(day);
}

/** Todas as noites de checkIn até checkOut − 1 estão livres. */
export function canStay(checkIn: IsoDate, checkOut: IsoDate, busy: Set<IsoDate>): boolean {
  if (checkOut <= checkIn) return false;
  for (let day = checkIn; day < checkOut; day = addDays(day, 1)) {
    if (busy.has(day)) return false;
  }
  return true;
}

/** Aviso depois de um clique: a saída escolhida deixa a estadia abaixo do mínimo. */
export type SelectionWarning = "min-nights" | null;

export interface SelectionResult {
  selection: StaySelection;
  warning: SelectionWarning;
}

/**
 * Novo estado do calendário depois de um clique no dia. Com entrada escolhida, uma saída que
 * dê menos noites que o mínimo geral NÃO é aceita: a entrada continua e vem o aviso "min-nights".
 */
export function nextSelection(
  state: StaySelection,
  clickedDay: IsoDate,
  busy: Set<IsoDate>,
  today: IsoDate,
  minNights = 1,
): SelectionResult {
  if (clickedDay < today) return { selection: state, warning: null };

  const startOver: StaySelection = isNightFree(clickedDay, busy)
    ? { checkIn: clickedDay, checkOut: null }
    : state;

  if (!state.checkIn || state.checkOut) return { selection: startOver, warning: null };
  if (clickedDay > state.checkIn && canStay(state.checkIn, clickedDay, busy)) {
    if (daysBetween(state.checkIn, clickedDay) < minNights) {
      return { selection: state, warning: "min-nights" };
    }
    return { selection: { checkIn: state.checkIn, checkOut: clickedDay }, warning: null };
  }
  return { selection: startOver, warning: null };
}

/** Como o dia aparece no calendário. */
export function dayState(
  day: IsoDate,
  busy: Set<IsoDate>,
  selection: StaySelection,
  today: IsoDate,
): DayState {
  if (day < today) return "past";

  const { checkIn, checkOut } = selection;
  if (checkIn === day) return "selected-start";
  if (checkOut === day) return "selected-end";
  if (checkIn && checkOut && checkIn < day && day < checkOut) return "selected-middle";

  if (!busy.has(day)) return "free";
  // Dia ocupado que ainda pode ser a saída: a noite anterior está livre.
  if (checkIn && !checkOut && day > checkIn && canStay(checkIn, day, busy)) return "checkout-only";
  return "busy";
}

/** O dia pode ser clicado (os demais ficam desabilitados). */
export function isDayClickable(state: DayState): boolean {
  return state !== "past" && state !== "busy";
}
