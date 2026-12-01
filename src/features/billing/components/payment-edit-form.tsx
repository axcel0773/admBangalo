"use client";

import { Check, ExternalLink, Paperclip } from "lucide-react";
import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { FieldRow } from "@/components/ui/form-layout";
import { useCloseInlineEdit } from "@/components/ui/inline-edit";
import { SelectField } from "@/components/ui/select-field";
import { SubmitButton } from "@/components/ui/submit-button";
import { TextareaField } from "@/components/ui/textarea-field";
import { fieldError, idleFormState, valueOf, type FormState } from "@/lib/forms";
import { formatMoneyInput } from "@/lib/format";
import { moneyProblem } from "@/lib/masks";

import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS, type PaymentKind, type PaymentMethod } from "../domain/payments";
import { ReceiptField } from "./receipt-field";

const toOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

interface PaymentEditFormProps {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  initial: { kind: PaymentKind; method: PaymentMethod; amount: number; paid_at: string; notes: string | null };
  today: string;
  ownerId: string;
  reservationId: string;
  /** Link do comprovante atual (null = sem comprovante). */
  receiptUrl: string | null;
}

/**
 * Correção de um lançamento, aberta pelo lápis. Também anexa o comprovante que ficou
 * esquecido, troca ou tira o que já está lá.
 */
export function PaymentEditForm({ action, initial, today, ownerId, reservationId, receiptUrl }: PaymentEditFormProps) {
  const [state, formAction] = useActionState(action, idleFormState);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const close = useCloseInlineEdit();

  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.status === "success") close();
  }

  const error = (name: string) => fieldError(state, name);
  const v = (name: string, fallback?: string) => valueOf(state, name, fallback);

  return (
    <form action={formAction} className="mb-3 flex flex-col gap-3 rounded-2xl bg-canvas p-3" noValidate>
      <p className="text-xs font-semibold text-ink-muted">Editar lançamento</p>
      <FormAlert state={state} />
      <FieldRow>
        <Field
          label="Valor (R$)"
          name="amount"
          inputMode="decimal"
          mask="money"
          validate={(value) => moneyProblem(value, { required: true, positive: true })}
          defaultValue={v("amount", formatMoneyInput(initial.amount))}
          required
          error={error("amount")}
        />
        <Field label="Data" name="paid_at" type="date" defaultValue={v("paid_at", initial.paid_at)} max={today} required error={error("paid_at")} />
      </FieldRow>
      <FieldRow>
        <SelectField label="Forma" name="method" options={toOptions(PAYMENT_METHOD_LABELS)} defaultValue={v("method", initial.method)} error={error("method")} />
        <SelectField label="Tipo" name="kind" options={toOptions(PAYMENT_KIND_LABELS)} defaultValue={v("kind", initial.kind)} error={error("kind")} />
      </FieldRow>
      <TextareaField label="Observação" name="notes" rows={2} placeholder="Opcional" defaultValue={v("notes", initial.notes ?? "")} error={error("notes")} />

      {receiptUrl ? (
        <div className="flex flex-col gap-2 rounded-xl bg-surface p-3">
          <span className="text-[13px] font-semibold text-ink-soft">Comprovante</span>
          <a
            href={receiptUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-control px-1 text-sm font-semibold text-primary-ink underline-offset-2 hover:underline"
          >
            <Paperclip className="size-4" aria-hidden="true" />
            Ver comprovante
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
          {!removing ? (
            <ReceiptField
              ownerId={ownerId}
              reservationId={reservationId}
              onUploadingChange={setUploading}
              name="new_receipt_path"
              label="Trocar por outro (opcional)"
              emptyText="Escolher outra foto ou PDF"
            />
          ) : null}
          <label className="flex min-h-11 items-center gap-2 text-sm text-ink-soft">
            <input
              type="checkbox"
              name="remove_receipt"
              checked={removing}
              onChange={(event) => setRemoving(event.target.checked)}
              className="size-5 accent-[var(--color-danger-ink)]"
            />
            Tirar este comprovante
          </label>
        </div>
      ) : (
        <ReceiptField
          ownerId={ownerId}
          reservationId={reservationId}
          onUploadingChange={setUploading}
          name="new_receipt_path"
          label="Comprovante (opcional)"
          emptyText="Anexar foto ou PDF do comprovante"
        />
      )}
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={close}>
          Cancelar
        </Button>
        <SubmitButton className="flex-1" pendingLabel="Salvando…" disabled={uploading}>
          <Check aria-hidden="true" />
          Salvar
        </SubmitButton>
      </div>
    </form>
  );
}
