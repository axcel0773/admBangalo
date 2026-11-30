"use client";

import { Check, HandCoins, Plus } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { FieldRow } from "@/components/ui/form-layout";
import { useCloseInlineEdit } from "@/components/ui/inline-edit";
import { SelectField } from "@/components/ui/select-field";
import { SubmitButton } from "@/components/ui/submit-button";
import { PAYMENT_METHOD_LABELS } from "@/features/billing/domain/payments";
import { fieldError, idleFormState, valueOf, type FormState } from "@/lib/forms";
import { formatMoneyInput } from "@/lib/format";

import { phoneForBrokerName, type Broker } from "../domain";
import { BrokerNameField, BrokerPhoneField, CommissionAmountField } from "./commission-fields";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

const METHOD_OPTIONS = Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({
  value,
  label,
}));

/** Fecha o painel quando a ação devolve sucesso (uma vez por resposta). */
function useCloseOnSuccess(state: FormState, close: () => void) {
  const handled = useRef(state);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (state === handled.current) return;
    handled.current = state;
    if (state.status === "success") closeRef.current();
  }, [state]);
}

interface CommissionFieldsFormProps {
  action: Action;
  brokers: Broker[];
  lodging: number;
  chargesTotal: number;
  initial?: { brokerName: string; brokerPhone: string | null; amount: number };
  title: string;
  onClose: () => void;
}

function CommissionFieldsForm({
  action,
  brokers,
  lodging,
  chargesTotal,
  initial,
  title,
  onClose,
}: CommissionFieldsFormProps) {
  const [state, formAction] = useActionState(action, idleFormState);
  useCloseOnSuccess(state, onClose);
  const [brokerName, setBrokerName] = useState(
    valueOf(state, "broker_name", initial?.brokerName ?? ""),
  );
  const [brokerPhone, setBrokerPhone] = useState(
    valueOf(state, "broker_phone", initial?.brokerPhone ?? ""),
  );
  // O telefone que veio do cadastro do corretor (não digitado) pode ser trocado ou limpo sozinho.
  const [phoneAuto, setPhoneAuto] = useState(
    state.status !== "error" && Boolean(initial?.brokerPhone),
  );
  const [amount, setAmount] = useState(
    valueOf(state, "amount", formatMoneyInput(initial?.amount ?? null)),
  );

  return (
    <form
      action={formAction}
      className="bg-canvas mb-3 flex flex-col gap-3 rounded-2xl p-3"
      noValidate
    >
      <p className="text-ink-muted text-xs font-semibold">{title}</p>
      <FormAlert state={state} />
      <BrokerNameField
        name="broker_name"
        value={brokerName}
        onChange={(next) => {
          setBrokerName(next);
          const result = phoneForBrokerName(brokers, next, brokerPhone, phoneAuto);
          setBrokerPhone(result.phone);
          setPhoneAuto(result.autoFilled);
        }}
        brokers={brokers}
        error={fieldError(state, "broker_name")}
      />
      <BrokerPhoneField
        name="broker_phone"
        value={brokerPhone}
        onChange={(next) => {
          setBrokerPhone(next);
          setPhoneAuto(false);
        }}
        error={fieldError(state, "broker_phone")}
      />
      <CommissionAmountField
        name="amount"
        value={amount}
        onChange={setAmount}
        lodging={lodging}
        chargesTotal={chargesTotal}
        error={fieldError(state, "amount")}
      />
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          Cancelar
        </Button>
        <SubmitButton className="flex-1" pendingLabel="Salvando…">
          <Check aria-hidden="true" />
          Salvar
        </SubmitButton>
      </div>
    </form>
  );
}

/** Edição pelo lápis (dentro do InlineEdit). */
export function CommissionEditForm(props: Omit<CommissionFieldsFormProps, "onClose" | "title">) {
  const close = useCloseInlineEdit();
  return <CommissionFieldsForm {...props} title="Editar comissão" onClose={close} />;
}

/** Reserva sem corretor: botão que abre o formulário. */
export function AddCommission({
  action,
  brokers,
  lodging,
  chargesTotal,
}: Pick<CommissionFieldsFormProps, "action" | "brokers" | "lodging" | "chargesTotal">) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button variant="secondary" block onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" />
        Adicionar comissão
      </Button>
    );
  }
  return (
    <div className="animate-expand origin-top">
      <CommissionFieldsForm
        action={action}
        brokers={brokers}
        lodging={lodging}
        chargesTotal={chargesTotal}
        title="Nova comissão"
        onClose={() => setOpen(false)}
      />
    </div>
  );
}

/** "Marcar como paga": abre data e forma do pagamento. */
export function PayCommission({ action, today }: { action: Action; today: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(action, idleFormState);
  useCloseOnSuccess(state, () => setOpen(false));

  if (!open) {
    return (
      <Button block onClick={() => setOpen(true)}>
        <HandCoins aria-hidden="true" />
        Marcar como paga
      </Button>
    );
  }

  return (
    <form
      action={formAction}
      className="animate-expand bg-canvas flex origin-top flex-col gap-3 rounded-2xl p-3"
      noValidate
    >
      <p className="text-ink-muted text-xs font-semibold">Pagamento da comissão</p>
      <FormAlert state={state} />
      <FieldRow>
        <Field
          label="Paga em"
          name="paid_on"
          type="date"
          defaultValue={valueOf(state, "paid_on", today)}
          max={today}
          required
          error={fieldError(state, "paid_on")}
        />
        <SelectField
          label="Forma"
          name="method"
          options={METHOD_OPTIONS}
          defaultValue={valueOf(state, "method", "pix")}
          error={fieldError(state, "method")}
        />
      </FieldRow>
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <SubmitButton className="flex-1" pendingLabel="Salvando…">
          <Check aria-hidden="true" />
          Confirmar
        </SubmitButton>
      </div>
    </form>
  );
}
