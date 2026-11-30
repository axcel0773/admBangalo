"use client";

import { Plus } from "lucide-react";
import { useActionState, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { FieldRow } from "@/components/ui/form-layout";
import { SubmitButton } from "@/components/ui/submit-button";
import { fieldError, idleFormState, valueOf, type FormState } from "@/lib/forms";
import { formatMoneyInput } from "@/lib/format";
import { moneyProblem } from "@/lib/masks";

interface InstallmentFormProps {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  /** Valor ainda sem parcela (sugestão). */
  suggestedAmount: number;
  suggestedDate: string;
  /** Já abre aberto (dentro de "Combinar datas"); Cancelar chama `onCancel`. */
  defaultOpen?: boolean;
  onCancel?: () => void;
}

/** Nova parcela prevista. Fecha sozinha depois de salvar. */
export function InstallmentForm({ action, suggestedAmount, suggestedDate, defaultOpen = false, onCancel }: InstallmentFormProps) {
  const [state, formAction] = useActionState(action, idleFormState);
  const [open, setOpen] = useState(defaultOpen);

  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.status === "success") setOpen(false);
  }

  // Dentro de "Combinar datas", avisa o painel para fechar depois de salvar.
  useEffect(() => {
    if (state.status === "success") onCancel?.();
  }, [state, onCancel]);

  if (!open) {
    return (
      <Button variant="ghost" block className="bg-canvas" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" />
        Adicionar parcela
      </Button>
    );
  }

  const error = (name: string) => fieldError(state, name);
  const v = (name: string, fallback?: string) => valueOf(state, name, fallback);

  return (
    <form action={formAction} className="animate-expand flex origin-top flex-col gap-3 rounded-2xl bg-canvas p-3" noValidate>
      {defaultOpen ? <p className="text-sm font-semibold">Nova data combinada</p> : null}
      <FormAlert state={state} />
      <Field label="Descrição" name="description" placeholder="Parcela 2" defaultValue={v("description")} required error={error("description")} />
      <FieldRow>
        <Field
          label="Valor (R$)"
          name="amount"
          inputMode="decimal" mask="money"
          validate={(value) => moneyProblem(value, { required: true, positive: true })}
          defaultValue={v("amount", suggestedAmount > 0 ? formatMoneyInput(suggestedAmount) : "")}
          required
          error={error("amount")}
        />
        <Field label="Vencimento" name="due_date" type="date" defaultValue={v("due_date", suggestedDate)} required error={error("due_date")} />
      </FieldRow>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          className="flex-1"
          onClick={() => {
            setOpen(false);
            onCancel?.();
          }}
        >
          Cancelar
        </Button>
        <SubmitButton className="flex-1">Adicionar</SubmitButton>
      </div>
    </form>
  );
}
