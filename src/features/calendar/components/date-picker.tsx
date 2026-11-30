"use client";

import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";

import { paths } from "@/components/layout/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { IsoDate } from "@/lib/dates";

import { buildMonthGrid, shiftCalendarMonth, type DayCheckouts, type NightOccupancy } from "../domain";

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];
const WEEKDAY_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const monthFormatter = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const dayFormatter = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

interface DatePickerProps {
  selected: IsoDate;
  today: IsoDate;
  /** Conteúdo do botão que abre o calendário. */
  children: ReactNode;
  /** Nome acessível do botão. */
  label?: string;
  className?: string;
  /** Bangalôs ocupados por noite (marca os dias com reserva). */
  occupancy?: NightOccupancy;
  /** Total de bangalôs ativos (para saber quando está tudo cheio). */
  chalets?: number;
  /** Bangalôs que liberam em cada dia (bolinha vermelha de saída). */
  checkouts?: DayCheckouts;
}

function checkoutLabel(names: string[]): string {
  if (names.length === 0) return "";
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
  return `, saída do ${list}`;
}

function occupancyLabel(busy: number, total: number): string {
  if (busy === 0) return "livre";
  if (total > 0 && busy >= total) return "tudo ocupado";
  return busy === 1 ? "1 bangalô ocupado" : `${busy} bangalôs ocupados`;
}

/**
 * Toque na data/semana → calendário do mês para escolher qualquer dia.
 * Celular: folha que sobe de baixo. Desktop: janela no centro. Usa <dialog> nativo
 * (foco preso, Esc fecha, leitor de tela anuncia como diálogo).
 */
export function DatePicker({
  selected,
  today,
  children,
  label = "Escolher data no calendário",
  className,
  occupancy = {},
  chalets = 0,
  checkouts = {},
}: DatePickerProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [month, setMonth] = useState(selected);
  const weeks = buildMonthGrid(month, today, selected);
  const title = monthFormatter.format(new Date(`${month.slice(0, 7)}-01T00:00:00Z`));

  function open() {
    setMonth(selected);
    dialogRef.current?.showModal();
  }

  function close() {
    dialogRef.current?.close();
  }

  function pick(date: IsoDate) {
    close();
    router.push(paths.calendar({ start: date, day: date }));
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-label={label}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-xl text-left transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-primary",
          className,
        )}
      >
        {children}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="date-picker-title"
        onClick={(event) => {
          // Toque fora da folha (no fundo escuro) fecha.
          if (event.target === event.currentTarget) close();
        }}
        className="fixed inset-x-0 bottom-0 m-0 mt-auto w-full max-w-none rounded-t-[28px] bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40 md:inset-0 md:m-auto md:max-w-sm md:rounded-[28px]"
      >
        <div className="flex flex-col gap-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-5">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-line md:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => setMonth(shiftCalendarMonth(month, -1))}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <h2 id="date-picker-title" className="font-display text-lg font-semibold" aria-live="polite">
              <span className="inline-block first-letter:uppercase">{title}</span>
            </h2>
            <Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => setMonth(shiftCalendarMonth(month, 1))}>
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>

          <table className="w-full table-fixed border-separate border-spacing-1 text-center" role="grid">
            <thead>
              <tr>
                {WEEKDAYS.map((letter, index) => (
                  <th key={WEEKDAY_NAMES[index]} scope="col" abbr={WEEKDAY_NAMES[index]} className="text-[11px] font-semibold text-ink-muted">
                    {letter}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week[0]?.date}>
                  {week.map((cell) => {
                    const busy = occupancy[cell.date] ?? 0;
                    const full = chalets > 0 && busy >= chalets;
                    const leaving = checkouts[cell.date] ?? [];
                    return (
                      <td key={cell.date} className="p-0">
                        <button
                          type="button"
                          onClick={() => pick(cell.date)}
                          aria-label={`${dayFormatter.format(new Date(`${cell.date}T00:00:00Z`))}, ${occupancyLabel(busy, chalets)}${checkoutLabel(leaving)}`}
                          aria-current={cell.isSelected ? "date" : undefined}
                          className={cn(
                            "relative flex aspect-square w-full min-h-10 flex-col items-center justify-center rounded-2xl text-[15px] font-semibold tabular-nums transition-colors",
                            cell.isSelected
                              ? "bg-primary text-on-primary"
                              : cell.isToday
                                ? "bg-primary-soft text-primary-ink"
                                : busy > 0 && cell.inMonth
                                  ? "bg-accent-soft text-accent-ink hover:bg-accent-soft/70"
                                  : cell.inMonth
                                    ? "text-ink hover:bg-subtle"
                                    : "text-ink-muted/50 hover:bg-subtle",
                          )}
                        >
                          {cell.dayNumber}
                          {busy > 0 || leaving.length > 0 ? (
                            <span aria-hidden="true" className="absolute bottom-1.5 flex gap-0.5">
                              {busy > 0 ? (
                                <span className={cn("size-1.5 rounded-full", cell.isSelected ? "bg-on-primary" : "bg-accent-ink")} />
                              ) : null}
                              {full ? (
                                <span className={cn("size-1.5 rounded-full", cell.isSelected ? "bg-on-primary" : "bg-accent-ink")} />
                              ) : null}
                              {leaving.length > 0 ? (
                                <span
                                  className={cn(
                                    "size-1.5 rounded-full bg-checkout",
                                    cell.isSelected && "ring-1 ring-on-primary",
                                  )}
                                />
                              ) : null}
                            </span>
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          {chalets > 0 ? (
            <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-accent-ink" />
                Com reserva
              </span>
              {chalets > 1 ? (
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="flex gap-0.5">
                    <span className="size-2 rounded-full bg-accent-ink" />
                    <span className="size-2 rounded-full bg-accent-ink" />
                  </span>
                  Todos ocupados
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-checkout" />
                Saída
              </span>
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={close}>
              <X aria-hidden="true" />
              Fechar
            </Button>
            <Button onClick={() => pick(today)}>
              <CalendarDays aria-hidden="true" />
              Hoje
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
