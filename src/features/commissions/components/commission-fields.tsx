"use client";

import { useId } from "react";

import { Field } from "@/components/ui/field";
import { formatCurrency, formatMoneyInput } from "@/lib/format";
import { moneyProblem, phoneProblem } from "@/lib/masks";
import { parseMoney } from "@/lib/money";

import {
  COMMISSION_PERCENTS,
  commissionForPercent,
  describeCommissionShare,
  findBrokerByName,
  type Broker,
} from "../domain";

interface BrokerNameFieldProps {
  name: string;
  value: string;
  onChange: (value: string) => void;
  brokers: Broker[];
  /** Chamado quando o nome digitado é de um corretor já cadastrado (para preencher o telefone). */
  onPick?: (broker: Broker) => void;
  error?: string;
}

/** Nome do corretor, sugerindo os já cadastrados (com o telefone ao lado). */
export function BrokerNameField({
  name,
  value,
  onChange,
  brokers,
  onPick,
  error,
}: BrokerNameFieldProps) {
  const listId = useId();
  return (
    <>
      <Field
        label="Nome do corretor"
        name={name}
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          onChange(next);
          const found = findBrokerByName(brokers, next);
          if (found) onPick?.(found);
        }}
        list={brokers.length > 0 ? listId : undefined}
        autoComplete="off"
        maxLength={80}
        required
        error={error}
        hint={brokers.length > 0 ? "Corretores já salvos aparecem ao digitar." : undefined}
      />
      {brokers.length > 0 ? (
        <datalist id={listId}>
          {brokers.map((broker) => (
            <option key={broker.id} value={broker.name} label={broker.phone ?? "sem telefone"} />
          ))}
        </datalist>
      ) : null}
    </>
  );
}

interface BrokerPhoneFieldProps {
  name: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/** WhatsApp do corretor (opcional); fica guardado para as próximas reservas. */
export function BrokerPhoneField({ name, value, onChange, error }: BrokerPhoneFieldProps) {
  return (
    <Field
      label="WhatsApp do corretor"
      name={name}
      type="tel"
      inputMode="tel"
      mask="phone"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      validate={phoneProblem}
      placeholder="(11) 98765-4321"
      error={error}
      hint="Preenchido sozinho para quem já foi salvo. Fica guardado para as próximas reservas."
    />
  );
}

interface CommissionAmountFieldProps {
  name: string;
  value: string;
  onChange: (value: string) => void;
  /** Hospedagem da reserva (sem taxas): base da comissão e dos atalhos de porcentagem. */
  lodging: number;
  /** Taxas da reserva, só para mostrar que não entram na conta. */
  chargesTotal?: number;
  error?: string;
}

/** Valor da comissão em reais, com atalhos de 5, 10 e 15% da hospedagem. */
export function CommissionAmountField({
  name,
  value,
  onChange,
  lodging,
  chargesTotal = 0,
  error,
}: CommissionAmountFieldProps) {
  const share = describeCommissionShare(parseMoney(value) ?? 0, lodging);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Field
        label="Comissão (R$)"
        name={name}
        inputMode="decimal"
        mask="money"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        validate={(raw) => moneyProblem(raw, { required: true, positive: true })}
        required
        error={error}
        hint={share ?? undefined}
      />
      {lodging > 0 ? (
        <>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Atalhos de porcentagem da hospedagem"
          >
            {COMMISSION_PERCENTS.map((percent) => {
              const amount = commissionForPercent(lodging, percent);
              const text = formatMoneyInput(amount);
              const active = parseMoney(value) === amount;
              return (
                <button
                  key={percent}
                  type="button"
                  onClick={() => onChange(text)}
                  aria-pressed={active}
                  className="border-line-strong text-ink-soft aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary-ink inline-flex min-h-10 items-center rounded-full border px-3.5 text-sm font-semibold transition-[color,background-color,border-color,transform] duration-200 active:scale-95"
                >
                  {percent}%
                </button>
              );
            })}
          </div>
          <div className="border-line-strong bg-subtle rounded-xl border border-dashed px-3 py-2.5 text-[13.5px] leading-relaxed">
            <div className="flex justify-between">
              <span>Hospedagem</span>
              <strong>{formatCurrency(lodging)}</strong>
            </div>
            {chargesTotal > 0 ? (
              <div className="text-ink-muted flex justify-between">
                <span>Taxas (não entram)</span>
                <span>{formatCurrency(chargesTotal)}</span>
              </div>
            ) : null}
            <p className="text-ink-muted mt-1">A comissão é calculada só sobre a hospedagem.</p>
          </div>
        </>
      ) : null}
    </div>
  );
}
