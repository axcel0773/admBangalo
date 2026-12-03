"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/cn";
import { addDays, daysBetween, startOfMonth, type IsoDate } from "@/lib/dates";

import { dayState, isDayClickable } from "../domain/availability";
import { monthGrid, monthTitle } from "../domain/calendar";
import type { DayState } from "../domain/types";
import { useBooking } from "./booking-state";

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];
const WEEKDAY_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const DESKTOP_QUERY = "(min-width: 1024px)";

const dayNameFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

const STATE_TEXT: Record<DayState, string> = {
  past: "já passou",
  busy: "ocupado",
  free: "livre",
  "checkout-only": "ocupado, pode ser o dia da saída",
  "selected-start": "entrada escolhida",
  "selected-middle": "na sua estadia",
  "selected-end": "saída escolhida",
};

/**
 * Ao escolher: a entrada e a saída "pulam" (pop) e os dias do meio se preenchem da esquerda
 * para a direita, um depois do outro. A animação só roda quando o dia muda de estado.
 */
const STATE_MOTION: Partial<Record<DayState, string>> = {
  "selected-start": "motion-safe:animate-pop",
  "selected-middle": "motion-safe:animate-fill origin-left",
  "selected-end": "motion-safe:animate-pop",
};

/** Atraso de cada dia da estadia (30 ms por noite desde a entrada, até 600 ms). */
function stayDelay(day: IsoDate, checkIn: IsoDate | null): string | undefined {
  if (!checkIn) return undefined;
  return `${Math.min(Math.max(daysBetween(checkIn, day), 0), 20) * 30}ms`;
}

const STATE_CLASSES: Record<DayState, string> = {
  past: "border-transparent text-site-night-line",
  busy: "border-site-busy bg-site-busy text-site-busy-text line-through",
  free: "border-site-night-line text-site-sand hover:border-site-sand",
  "checkout-only":
    "border-site-busy bg-site-busy text-site-busy-text line-through hover:border-site-peach",
  "selected-start": "border-site-peach bg-site-peach font-semibold text-site-ink",
  "selected-middle": "border-site-peach bg-site-peach font-semibold text-site-ink",
  "selected-end": "border-site-peach bg-site-peach font-semibold text-site-ink",
};

function dayAriaLabel(day: IsoDate, state: DayState): string {
  const weekday = WEEKDAY_NAMES[new Date(`${day}T00:00:00Z`).getUTCDay()];
  return `${dayNameFormatter.format(new Date(`${day}T00:00:00Z`))}, ${weekday}, ${STATE_TEXT[state]}`;
}

const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

function MonthGrid({
  month,
  focusDay,
  onPick,
  onKeyDown,
  registerButton,
  className,
}: {
  month: IsoDate;
  focusDay: IsoDate | null;
  onPick: (day: IsoDate) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>, day: IsoDate) => void;
  registerButton: (day: IsoDate, element: HTMLButtonElement | null) => void;
  className?: string;
}) {
  const { busy, state, data } = useBooking();
  const titleId = `mes-${month}`;

  return (
    <div
      className={cn(
        "motion-safe:animate-fade flex flex-1 flex-col gap-2.5 lg:basis-[260px]",
        className,
      )}
    >
      <span id={titleId} className="font-display hidden text-[22px] lg:block">
        {monthTitle(month)}
      </span>
      <div role="grid" aria-labelledby={titleId} className="flex flex-col gap-1">
        <div
          role="row"
          className="text-site-night-text grid grid-cols-7 gap-1 text-center text-[12px]"
        >
          {WEEKDAYS.map((letter, index) => (
            <span key={index} role="columnheader" aria-label={WEEKDAY_NAMES[index]}>
              {letter}
            </span>
          ))}
        </div>
        {monthGrid(month).map((week, weekIndex) => (
          <div key={weekIndex} role="row" className="grid grid-cols-7 gap-1">
            {week.map((day, index) => {
              if (!day) return <span key={`vazio-${index}`} role="gridcell" className="h-[42px]" />;
              const current = dayState(day, busy, state, data.today);
              const clickable = isDayClickable(current);
              return (
                <span key={day} role="gridcell">
                  <button
                    ref={(element) => registerButton(day, element)}
                    type="button"
                    tabIndex={day === focusDay ? 0 : -1}
                    aria-label={dayAriaLabel(day, current)}
                    aria-disabled={!clickable}
                    aria-pressed={current.startsWith("selected")}
                    data-day={day}
                    data-state={current}
                    style={
                      current === "selected-middle" || current === "selected-end"
                        ? { animationDelay: stayDelay(day, state.checkIn) }
                        : undefined
                    }
                    onClick={() => clickable && onPick(day)}
                    onKeyDown={(event) => onKeyDown(event, day)}
                    className={cn(
                      "focus-visible:outline-site-peach h-[42px] w-full rounded-[10px] border text-[15px] transition-[background-color,border-color,color,transform] duration-200 ease-(--ease-out-soft)",
                      clickable ? "cursor-pointer active:scale-90" : "cursor-default",
                      STATE_CLASSES[current],
                      STATE_MOTION[current],
                    )}
                  >
                    {Number(day.slice(8))}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Calendário de disponibilidade: 1 mês no celular, 2 lado a lado no desktop, 12 meses navegáveis.
 * Teclado: setas movem o foco entre os dias (roving tabindex), Enter/Espaço escolhe.
 */
export function StayCalendar() {
  const { state, months, data, pickDay, setMonth } = useBooking();
  const monthIndex = Math.max(months.indexOf(state.month), 0);
  const second = months[monthIndex + 1];
  const buttons = useRef(new Map<IsoDate, HTMLButtonElement>());
  const [focusDay, setFocusDay] = useState<IsoDate>(state.checkIn ?? data.today);
  const [pendingFocus, setPendingFocus] = useState<IsoDate | null>(null);

  // Cada mês na tela tem um dia com tabIndex 0 (o 2º mês só existe no desktop).
  const visible = [state.month, second].filter((month): month is IsoDate => Boolean(month));
  const firstFocus =
    startOfMonth(focusDay) === state.month
      ? focusDay
      : state.month === startOfMonth(data.today)
        ? data.today
        : state.month;
  const secondFocus = second && startOfMonth(focusDay) === second ? focusDay : null;

  // Foco é efeito no DOM (mundo externo): só depois de renderizar o mês certo.
  useEffect(() => {
    if (!pendingFocus) return;
    buttons.current.get(pendingFocus)?.focus();
  }, [pendingFocus, state.month]);

  function registerButton(day: IsoDate, element: HTMLButtonElement | null) {
    if (element) buttons.current.set(day, element);
    else buttons.current.delete(day);
  }

  function goTo(index: number) {
    const target = months[index];
    if (target) setMonth(target);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, day: IsoDate) {
    const step = KEY_STEPS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const target = addDays(day, step);
    const targetMonth = startOfMonth(target);
    if (!months.includes(targetMonth) || target < data.today) return;

    const desktop = window.matchMedia(DESKTOP_QUERY).matches;
    const shown = desktop ? visible : [state.month];
    if (!shown.includes(targetMonth)) {
      // Andou para fora do que está na tela: muda o mês (para a frente ou para trás).
      setMonth(
        targetMonth > state.month && desktop
          ? (months[months.indexOf(targetMonth) - 1] ?? targetMonth)
          : targetMonth,
      );
    }
    setFocusDay(target);
    setPendingFocus(target);
  }

  const arrow =
    "flex size-11 items-center justify-center rounded-full border border-site-night-line text-site-sand transition-[border-color,background-color,transform] duration-200 disabled:opacity-30 enabled:hover:border-site-sand enabled:hover:bg-white/5 enabled:active:scale-90";

  return (
    <div className="bg-site-night flex flex-col gap-2.5 rounded-[22px] p-4 lg:flex-[999_1_560px] lg:gap-4 lg:rounded-3xl lg:p-7">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Mês anterior"
          disabled={monthIndex === 0}
          onClick={() => goTo(monthIndex - 1)}
          className={arrow}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <span aria-live="polite" className="font-display text-[20px] lg:sr-only">
          {monthTitle(state.month)}
        </span>
        <button
          type="button"
          aria-label="Próximo mês"
          disabled={monthIndex >= months.length - 1}
          onClick={() => goTo(monthIndex + 1)}
          className={arrow}
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="flex gap-7">
        {/* A chave é o mês: ao trocar de mês, a grade nova entra com um fade curto. */}
        <MonthGrid
          key={state.month}
          month={state.month}
          focusDay={firstFocus}
          onPick={(day) => {
            setFocusDay(day);
            pickDay(day);
          }}
          onKeyDown={onKeyDown}
          registerButton={registerButton}
        />
        {second ? (
          <MonthGrid
            key={second}
            month={second}
            focusDay={secondFocus}
            onPick={(day) => {
              setFocusDay(day);
              pickDay(day);
            }}
            onKeyDown={onKeyDown}
            registerButton={registerButton}
            className="hidden lg:flex"
          />
        ) : null}
      </div>
      <ul className="text-site-night-text m-0 flex list-none gap-3.5 p-0 pt-1 text-[12px] lg:gap-5 lg:text-[13px]">
        <li className="flex items-center gap-1.5 lg:gap-2">
          <span
            className="border-site-night-text/60 size-3 rounded-[3px] border lg:size-3.5"
            aria-hidden="true"
          />
          Livre
        </li>
        <li className="flex items-center gap-1.5 lg:gap-2">
          <span className="bg-site-busy size-3 rounded-[3px] lg:size-3.5" aria-hidden="true" />
          Ocupado
        </li>
        <li className="flex items-center gap-1.5 lg:gap-2">
          <span className="bg-site-peach size-3 rounded-[3px] lg:size-3.5" aria-hidden="true" />
          Sua estadia
        </li>
      </ul>
    </div>
  );
}
