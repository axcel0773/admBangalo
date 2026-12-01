import { startOfMonth, type IsoDate } from "@/lib/dates";

import { busyNights, canStay } from "./availability";
import type { BusyRange, SiteChalet } from "./types";

/** Pessoas sugeridas quando a URL não diz (o mais comum é casal). */
export const DEFAULT_GUESTS = 2;

export interface BookingState {
  chaletId: string;
  checkIn: IsoDate | null;
  checkOut: IsoDate | null;
  guests: number;
  /** Primeiro mês mostrado no calendário. */
  month: IsoDate;
}

export interface BookingParamsInput {
  chaletId?: string;
  checkIn?: IsoDate;
  checkOut?: IsoDate;
  guests?: number;
}

export function clampGuests(guests: number, maxGuests: number): number {
  return Math.min(Math.max(Math.round(guests), 1), Math.max(maxGuests, 1));
}

/**
 * Estado inicial do planejador a partir da URL (link compartilhado).
 * Bangalô desconhecido vira o primeiro; datas no passado, invertidas ou que
 * atravessam noite ocupada são ignoradas; pessoas ficam entre 1 e a capacidade.
 */
export function initialBooking(
  params: BookingParamsInput,
  chalets: SiteChalet[],
  busy: BusyRange[],
  today: IsoDate,
): BookingState | null {
  const chalet = chalets.find((item) => item.id === params.chaletId) ?? chalets[0];
  if (!chalet) return null;

  const nights = busyNights(busy, chalet.id);
  const { checkIn, checkOut } = params;
  const validStay = Boolean(
    checkIn && checkOut && checkIn >= today && canStay(checkIn, checkOut, nights),
  );
  const validStart = Boolean(checkIn && checkIn >= today && !nights.has(checkIn));

  const start = validStay || validStart ? (checkIn ?? null) : null;
  return {
    chaletId: chalet.id,
    checkIn: start,
    checkOut: validStay ? (checkOut ?? null) : null,
    guests: clampGuests(params.guests ?? DEFAULT_GUESTS, chalet.maxGuests),
    month: startOfMonth(start ?? today),
  };
}

/** Parâmetros da URL para o estado atual (para quem compartilhar o link). */
export function bookingSearch(state: BookingState): string {
  const params = new URLSearchParams({ bangalo: state.chaletId });
  if (state.checkIn) params.set("entrada", state.checkIn);
  if (state.checkOut) params.set("saida", state.checkOut);
  params.set("pessoas", String(state.guests));
  return `?${params.toString()}`;
}
