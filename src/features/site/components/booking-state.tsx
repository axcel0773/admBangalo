"use client";

import { createContext, use, useState, type ReactNode } from "react";

import { formatShortDate, type IsoDate } from "@/lib/dates";

import { busyNights, nextSelection, type SelectionWarning } from "../domain/availability";
import { bookingSearch, clampGuests, type BookingState } from "../domain/booking";
import { MONTHS_AHEAD, monthsAhead } from "../domain/calendar";
import { estimateStay, fromPrice, type StayEstimate } from "../domain/estimate";
import type { BusyRange, SiteChalet, SiteFee, SitePackage } from "../domain/types";
import { bookingMessage, whatsappUrl } from "../domain/whatsapp";

/**
 * Estado do planejador, compartilhado pela barra da capa (desktop), pelo calendário e
 * pela barra fixa do celular. Só estas peças são cliente; o resto da página é servidor.
 */

export interface BookingData {
  chalets: SiteChalet[];
  busy: BusyRange[];
  fees: SiteFee[];
  packages: SitePackage[];
  whatsappPhone: string | null;
  /** Estadia mínima geral, em noites. */
  minNights: number;
  /** "a combinar": linha "Energia" na estimativa. */
  energyNote: string | null;
  today: IsoDate;
}

interface BookingContextValue {
  data: BookingData;
  state: BookingState;
  chalet: SiteChalet;
  busy: Set<IsoDate>;
  months: IsoDate[];
  estimate: StayEstimate | null;
  /** Aviso do último clique no calendário (saída abaixo do mínimo); some no clique seguinte. */
  warning: SelectionWarning;
  /** "a partir de" do bangalô escolhido. */
  fromPrice: number;
  message: string;
  /** null quando a dona ainda não cadastrou o WhatsApp. */
  whatsappHref: string | null;
  selectChalet: (chaletId: string) => void;
  pickDay: (day: IsoDate) => void;
  setGuests: (guests: number) => void;
  setMonth: (month: IsoDate) => void;
}

const BookingContext = createContext<BookingContextValue | null>(null);

export function useBooking(): BookingContextValue {
  const value = use(BookingContext);
  if (!value) throw new Error("useBooking precisa estar dentro do BookingProvider");
  return value;
}

/** Leva a pessoa ao calendário (sem animação para quem pediu menos movimento). */
export function scrollToPlanner(): void {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document
    .getElementById("reservar")
    ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

/** "05/12" ou "Escolha". */
export function dayLabel(day: IsoDate | null): string {
  return day ? formatShortDate(day) : "Escolha";
}

export function BookingProvider({
  data,
  initial,
  children,
}: {
  data: BookingData;
  initial: BookingState;
  children: ReactNode;
}) {
  const [state, setState] = useState<BookingState>(initial);
  const [warning, setWarning] = useState<SelectionWarning>(null);
  const chalet = data.chalets.find((item) => item.id === state.chaletId) ?? data.chalets[0]!;
  const busy = busyNights(data.busy, chalet.id);
  const months = monthsAhead(data.today, MONTHS_AHEAD);

  const estimate =
    state.checkIn && state.checkOut
      ? estimateStay({
          chalet,
          checkIn: state.checkIn,
          checkOut: state.checkOut,
          guests: state.guests,
          fees: data.fees,
          packages: data.packages,
          minNights: data.minNights,
        })
      : null;

  const message = bookingMessage({
    chaletName: chalet.name,
    checkIn: state.checkIn,
    checkOut: state.checkOut,
    nights: estimate?.nights,
    guests: estimate ? state.guests : undefined,
  });

  function update(next: BookingState) {
    setState(next);
    setWarning(null);
    // Link compartilhável com a mesma seleção (sem nova entrada no histórico).
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${bookingSearch(next)}${window.location.hash}`,
    );
  }

  const value: BookingContextValue = {
    data,
    state,
    chalet,
    busy,
    months,
    estimate,
    warning,
    fromPrice: fromPrice(chalet, data.today),
    message,
    whatsappHref: data.whatsappPhone ? whatsappUrl(data.whatsappPhone, message) : null,
    selectChalet(chaletId) {
      const target = data.chalets.find((item) => item.id === chaletId);
      if (!target) return;
      // Trocar de bangalô limpa as datas e respeita a capacidade do novo.
      update({
        ...state,
        chaletId,
        checkIn: state.chaletId === chaletId ? state.checkIn : null,
        checkOut: state.chaletId === chaletId ? state.checkOut : null,
        guests: clampGuests(state.guests, target.maxGuests),
      });
    },
    pickDay(day) {
      const result = nextSelection(state, day, busy, data.today, data.minNights);
      const { selection } = result;
      setWarning(result.warning);
      if (selection.checkIn === state.checkIn && selection.checkOut === state.checkOut) return;
      update({ ...state, ...selection });
    },
    setGuests(guests) {
      update({ ...state, guests: clampGuests(guests, chalet.maxGuests) });
    },
    setMonth(month) {
      if (!months.includes(month)) return;
      setState({ ...state, month });
    },
  };

  return <BookingContext value={value}>{children}</BookingContext>;
}
