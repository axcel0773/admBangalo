"use client";

import { pluralize } from "@/lib/format";
import { cn } from "@/lib/cn";

import { dayLabel, scrollToPlanner, useBooking } from "./booking-state";
import { pill } from "./site-ui";

/** Só no desktop: cartão sobre a foto da capa com a escolha atual do planejador. */
export function BookingBar() {
  const { chalet, state } = useBooking();
  const fields = [
    { label: "Bangalô", value: chalet.name, grow: "flex-[1_1_200px]" },
    { label: "Entrada", value: dayLabel(state.checkIn), grow: "flex-[1_1_150px]" },
    { label: "Saída", value: dayLabel(state.checkOut), grow: "flex-[1_1_150px]" },
    {
      label: "Pessoas",
      value: pluralize(state.guests, "pessoa", "pessoas"),
      grow: "flex-[1_1_130px]",
    },
  ];

  return (
    <section
      aria-label="Resumo da reserva"
      data-no-reveal
      className="mx-auto hidden w-full max-w-[1240px] px-10 lg:block"
    >
      <div className="bg-site-paper shadow-site-bar relative -mt-11 flex flex-wrap items-stretch gap-2 rounded-3xl p-[18px]">
        {fields.map((field) => (
          <button
            key={field.label}
            type="button"
            onClick={scrollToPlanner}
            className={cn(
              "bg-site-sand text-site-ink hover:bg-site-line/50 flex flex-col rounded-2xl px-4 py-2.5 text-left transition-[background-color,transform] duration-200 active:scale-[0.98]",
              field.grow,
            )}
          >
            <span className="text-site-muted text-[12px] tracking-[0.1em] uppercase">
              {field.label}
            </span>
            <span className="font-semibold">{field.value}</span>
          </button>
        ))}
        <a
          href="#reservar"
          className={cn(pill.base, pill.ink, "min-h-[60px] flex-none rounded-2xl px-[30px]")}
        >
          Escolher datas
        </a>
      </div>
    </section>
  );
}
