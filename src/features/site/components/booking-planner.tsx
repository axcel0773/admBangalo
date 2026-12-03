"use client";

import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatCurrencyRounded, pluralize } from "@/lib/format";

import { shortChaletName } from "../domain/whatsapp";
import { dayLabel, useBooking } from "./booking-state";
import { StayCalendar } from "./stay-calendar";
import { external, pill, WhatsappIcon } from "./site-ui";

function ChaletPicker() {
  const { data, state, selectChalet } = useBooking();

  return (
    <div
      role="radiogroup"
      aria-label="Bangalô"
      className="bg-site-night-2 grid grid-cols-2 gap-1.5 rounded-full p-[5px] lg:flex lg:gap-2 lg:p-1.5"
    >
      {data.chalets.map((chalet) => {
        const checked = chalet.id === state.chaletId;
        return (
          <button
            key={chalet.id}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => selectChalet(chalet.id)}
            className={cn(
              "h-11 truncate rounded-full px-3 text-[15px] font-semibold transition-[background-color,color,transform] duration-200 ease-(--ease-out-soft) active:scale-[0.97] lg:px-5",
              checked ? "bg-site-sand text-site-ink" : "text-site-sand hover:bg-site-night",
            )}
          >
            <span className="lg:hidden">{shortChaletName(chalet.name)}</span>
            <span className="hidden lg:inline">{chalet.name}</span>
          </button>
        );
      })}
    </div>
  );
}

function GuestsStepper() {
  const { state, chalet, setGuests } = useBooking();
  const control =
    "flex size-11 items-center justify-center rounded-full border border-site-line bg-site-paper text-site-ink transition-[border-color,transform,opacity] duration-200 enabled:hover:border-site-ink enabled:active:scale-90 disabled:opacity-40";

  return (
    <div className="flex items-center justify-between">
      <span id="pessoas-rotulo" className="font-semibold">
        Pessoas
      </span>
      <div role="group" aria-labelledby="pessoas-rotulo" className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Menos pessoas"
          disabled={state.guests <= 1}
          onClick={() => setGuests(state.guests - 1)}
          className={control}
        >
          <Minus className="size-5" aria-hidden="true" />
        </button>
        {/* A região "ao vivo" fica fixa (o leitor de tela anuncia); só o número entra de novo. */}
        <span aria-live="polite" className="min-w-[18px] text-center font-semibold">
          <span key={state.guests} className="motion-safe:animate-pop inline-block">
            {state.guests}
          </span>
        </span>
        <button
          type="button"
          aria-label="Mais pessoas"
          disabled={state.guests >= chalet.maxGuests}
          onClick={() => setGuests(state.guests + 1)}
          className={control}
        >
          <Plus className="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Estimate() {
  const { data, state, estimate, warning } = useBooking();

  if (!estimate) {
    // Saída com menos noites que o mínimo: o aviso toma o lugar do texto de ajuda até o próximo clique.
    if (warning === "min-nights") {
      return (
        <p
          role="status"
          className="bg-site-warn-soft text-site-warn-ink m-0 rounded-xl px-3 py-2 text-[14px]"
        >
          A estadia mínima é de {pluralize(data.minNights, "noite", "noites")}. Escolha outro dia de
          saída.
        </p>
      );
    }
    return (
      <p className="text-site-ink-soft m-0 text-[15px] lg:text-[17px]">
        {state.checkIn
          ? "Agora escolha o dia da saída."
          : "Escolha a entrada e a saída no calendário para ver a estimativa."}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 text-[15px]">
      {estimate.breakdown.groups.map((group, index) => (
        <div key={index} className="flex justify-between gap-3">
          <span className="text-site-ink-soft">
            {pluralize(group.nights, "noite", "noites")} × {formatCurrencyRounded(group.rate)}
            {group.label ? ` (${group.label})` : ""}
          </span>
          <span>{formatCurrencyRounded(group.nights * group.rate)}</span>
        </div>
      ))}
      {estimate.charges.map((line) => (
        <div key={line.description} className="flex justify-between gap-3">
          <span className="text-site-ink-soft">{line.description}</span>
          <span>{formatCurrencyRounded(line.total)}</span>
        </div>
      ))}
      {estimate.pendingCharges.map((name) => (
        <div key={name} className="flex justify-between gap-3">
          <span className="text-site-ink-soft">{name}</span>
          <span className="text-site-ink-soft">cobrada pelo consumo</span>
        </div>
      ))}
      {/* Energia "a combinar": informativa, fora do total (e sem repetir uma taxa medida de energia). */}
      {data.energyNote && !estimate.pendingCharges.some((name) => /energia/i.test(name)) ? (
        <div className="flex justify-between gap-3">
          <span className="text-site-ink-soft">Energia</span>
          <span className="text-site-ink-soft">{data.energyNote}</span>
        </div>
      ) : null}
      <div className="flex items-baseline justify-between pt-1.5 lg:pt-2">
        <span className="font-semibold">Estimativa</span>
        {/* Muda a chave a cada novo total: o valor entra de novo, com destaque. */}
        <span
          key={estimate.total}
          className="font-display motion-safe:animate-rise text-[28px] lg:text-[34px]"
        >
          {formatCurrencyRounded(estimate.total)}
        </span>
      </div>
      {estimate.matchingPackage ? (
        <p className="text-site-ink-soft m-0 text-[14px]">
          Ou o pacote {estimate.matchingPackage.name}:{" "}
          {formatCurrencyRounded(estimate.matchingPackage.total)}
        </p>
      ) : null}
      {estimate.belowMinNights ? (
        <p
          role="status"
          className="bg-site-warn-soft text-site-warn-ink m-0 rounded-xl px-3 py-2 text-[14px]"
        >
          Nesta época a estadia mínima é de {pluralize(estimate.minNights, "noite", "noites")}.
        </p>
      ) : null}
      <span className="text-site-muted text-[13px]">
        Valor aproximado. O preço final vem no orçamento, com a chave Pix para o sinal.
      </span>
    </div>
  );
}

function StaySummary() {
  const { state, chalet, message, whatsappHref } = useBooking();

  return (
    <aside
      aria-label="Resumo da estadia"
      className="bg-site-paper text-site-ink flex flex-col gap-3.5 rounded-[22px] p-[18px] lg:flex-[1_1_340px] lg:gap-4 lg:rounded-3xl lg:p-7"
    >
      <span className="font-display hidden text-[26px] lg:block">{chalet.name}</span>
      <dl className="m-0 grid grid-cols-2 gap-2">
        <div className="bg-site-sand flex flex-col rounded-[14px] px-3 py-2 lg:px-3.5 lg:py-2.5">
          <dt className="text-site-muted text-[12px]">Entrada</dt>
          <dd className="m-0 font-semibold">{dayLabel(state.checkIn)}</dd>
        </div>
        <div className="bg-site-sand flex flex-col rounded-[14px] px-3 py-2 lg:px-3.5 lg:py-2.5">
          <dt className="text-site-muted text-[12px]">Saída</dt>
          <dd className="m-0 font-semibold">{dayLabel(state.checkOut)}</dd>
        </div>
      </dl>
      <GuestsStepper />
      <div className="bg-site-line/60 h-px" />
      <div aria-live="polite">
        <Estimate />
      </div>
      {whatsappHref ? (
        // Sem datas, a mensagem leva só o bangalô escolhido. Em uma linha só: num cartão
        // estreito o texto encurta para "Pedir orçamento" (consulta de contêiner).
        <div className="@container">
          <a
            href={whatsappHref}
            {...external}
            className={cn(
              pill.base,
              pill.whatsapp,
              "flex min-h-14 w-full gap-2 px-3 text-[15px] whitespace-nowrap",
            )}
          >
            <WhatsappIcon />
            <span className="@min-[280px]:hidden">Pedir orçamento</span>
            <span className="hidden @min-[280px]:inline">Pedir orçamento no WhatsApp</span>
          </a>
        </div>
      ) : (
        <p className="m-0 font-semibold">Contato em breve.</p>
      )}
      <p className="bg-site-sand text-site-ink-soft m-0 rounded-[14px] px-3 py-2.5 text-[13px] lg:px-3.5 lg:py-3">
        <strong className="text-site-ink">Mensagem pronta:</strong> {message}
      </p>
    </aside>
  );
}

/** Seção escura "Monte sua estadia": bangalô, calendário, pessoas e estimativa. */
export function BookingPlanner() {
  return (
    <section
      id="reservar"
      aria-labelledby="titulo-reservar"
      className="bg-site-ink text-site-sand mt-14 scroll-mt-2 lg:mt-[72px]"
    >
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-5 px-5 py-12 lg:gap-9 lg:px-10 lg:py-20">
        <div className="flex flex-col gap-5 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between lg:gap-6">
          <div className="flex flex-col gap-1.5 lg:gap-2.5">
            <span className="text-site-peach text-[12px] font-semibold tracking-[0.16em] uppercase lg:text-[13px]">
              Disponibilidade
            </span>
            <h2
              id="titulo-reservar"
              className="font-display m-0 text-[36px] leading-[1.05] font-normal lg:text-[52px]"
            >
              Monte sua estadia
            </h2>
          </div>
          <ChaletPicker />
        </div>
        <div className="flex flex-col gap-5 lg:flex-row lg:flex-wrap lg:items-start lg:gap-7">
          <StayCalendar />
          <StaySummary />
        </div>
      </div>
    </section>
  );
}
