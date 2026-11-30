"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { TextareaField } from "@/components/ui/textarea-field";
import { cn } from "@/lib/cn";
import { fieldError, valueOf, type FormState } from "@/lib/forms";
import { formatMoneyInput } from "@/lib/format";
import { moneyProblem } from "@/lib/masks";
import { parseMoney } from "@/lib/money";

import { PAYMENT_METHOD_LABELS, type PaymentKind, type PaymentMethod } from "../domain/payments";
import { ReceiptField } from "./receipt-field";

export type ReceiveMode = "receive" | "other" | "refund";

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

interface ReceiveFormProps {
  /** Estado e ação vêm do painel, que fecha o formulário depois de salvar. */
  state: FormState;
  formAction: (formData: FormData) => void;
  mode: ReceiveMode;
  /** Valor já preenchido (o próximo a receber, ou o pago na devolução). */
  suggestedAmount: number;
  /** Já recebido e saldo, para escolher sozinho o tipo (sinal, parcela ou saldo). */
  paid: number;
  balance: number;
  today: string;
  ownerId: string;
  reservationId: string;
  onCancel: () => void;
}

/** Tipo do lançamento a partir do valor: o que zera é saldo, o primeiro parcial é sinal, o resto é parcela. */
function kindFor(mode: ReceiveMode, amount: number, paid: number, balance: number): PaymentKind {
  if (mode === "refund") return "refund";
  if (amount >= balance - 0.005) return "balance";
  return paid <= 0 ? "deposit" : "installment";
}

/**
 * "Recebi": valor, forma e data já preenchidos. Não aceita data no futuro: o que ainda vai
 * entrar é combinado em "Combinar datas", não pagamento.
 */
export function ReceiveForm({
  state,
  formAction,
  mode,
  suggestedAmount,
  paid,
  balance,
  today,
  ownerId,
  reservationId,
  onCancel,
}: ReceiveFormProps) {
  const [uploading, setUploading] = useState(false);
  const [amount, setAmount] = useState(
    valueOf(state, "amount", suggestedAmount > 0 ? formatMoneyInput(suggestedAmount) : ""),
  );
  const [method, setMethod] = useState<PaymentMethod>(
    METHODS.find((option) => option === valueOf(state, "method", "pix")) ?? "pix",
  );
  const refund = mode === "refund";
  const kind = kindFor(mode, parseMoney(amount) ?? 0, paid, balance);

  return (
    <form action={formAction} className="animate-expand flex origin-top flex-col gap-3 rounded-2xl bg-canvas p-3" noValidate>
      <p className="text-sm font-semibold">{refund ? "Devolvi dinheiro ao hóspede" : "Recebi um pagamento"}</p>
      <FormAlert state={state} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="method" value={method} />

      <Field
        label="Valor (R$)"
        name="amount"
        inputMode="decimal"
        mask="money"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        validate={(value) => moneyProblem(value, { required: true, positive: true })}
        required
        error={fieldError(state, "amount")}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold text-ink-soft">{refund ? "Como devolveu?" : "Como pagou?"}</legend>
        <div className="flex flex-wrap gap-2">
          {METHODS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={method === option}
              onClick={() => setMethod(option)}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full border border-line-strong px-4 text-sm font-semibold text-ink-soft transition-[color,background-color,border-color,transform] duration-200 active:scale-95",
                "aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary-ink",
              )}
            >
              {PAYMENT_METHOD_LABELS[option]}
            </button>
          ))}
        </div>
        {fieldError(state, "method") ? (
          <p className="text-xs font-semibold text-danger-ink">{fieldError(state, "method")}</p>
        ) : null}
      </fieldset>

      <Field
        label={refund ? "Quando devolveu" : "Quando entrou"}
        name="paid_at"
        type="date"
        defaultValue={valueOf(state, "paid_at", today)}
        max={today}
        validate={(value) =>
          value > today
            ? "Essa data ainda não chegou. Registre só quando o dinheiro entrar; para anotar quando ele vai pagar, use “Combinar datas”."
            : null
        }
        required
        error={fieldError(state, "paid_at")}
      />
      <TextareaField
        label="Observação (opcional)"
        name="notes"
        rows={2}
        defaultValue={valueOf(state, "notes")}
        error={fieldError(state, "notes")}
      />
      <ReceiptField ownerId={ownerId} reservationId={reservationId} onUploadingChange={setUploading} />

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onCancel}>
          Cancelar
        </Button>
        <SubmitButton className="flex-1" pendingLabel="Salvando…" disabled={uploading}>
          Confirmar
        </SubmitButton>
      </div>
    </form>
  );
}
