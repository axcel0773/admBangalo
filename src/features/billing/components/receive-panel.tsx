"use client";

import { CalendarClock, Check, Plus, Undo2, X } from "lucide-react";
import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import type { IsoDate } from "@/lib/dates";
import { idleFormState, type FormState } from "@/lib/forms";
import { formatCurrency } from "@/lib/format";

import { InstallmentForm } from "./installment-form";
import { ReceiveForm, type ReceiveMode } from "./receive-form";
import { SplitPlanForm } from "./split-plan-form";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

interface ReceivePanelProps {
  registerAction: Action;
  splitAction: Action;
  installmentAction: Action;
  /** Próximo valor a receber (primeira linha de "Falta receber"). */
  nextAmount: number;
  total: number;
  paid: number;
  balance: number;
  cancelled: boolean;
  hasSchedule: boolean;
  checkIn: IsoDate;
  today: IsoDate;
  firstPaidOn: string | null;
  ownerId: string;
  reservationId: string;
}

type Panel = ReceiveMode | "plan" | null;

/** Botões do cartão de pagamentos: "Recebi", "Outro valor", "Combinar datas" e devolução. */
export function ReceivePanel({
  registerAction,
  splitAction,
  installmentAction,
  nextAmount,
  total,
  paid,
  balance,
  cancelled,
  hasSchedule,
  checkIn,
  today,
  firstPaidOn,
  ownerId,
  reservationId,
}: ReceivePanelProps) {
  const [state, formAction] = useActionState(registerAction, idleFormState);
  const [open, setOpen] = useState<Panel>(null);

  // Fecha depois de salvar, e "Combinar datas" fecha quando as datas aparecem no cartão.
  const [handled, setHandled] = useState(state);
  const [scheduled, setScheduled] = useState(hasSchedule);
  if (state !== handled) {
    setHandled(state);
    if (state.status === "success") setOpen(null);
  }
  if (hasSchedule !== scheduled) {
    setScheduled(hasSchedule);
    if (open === "plan") setOpen(null);
  }

  const canReceive = !cancelled && balance > 0;
  const canRefund = paid > 0;

  if (open === "receive" || open === "other" || open === "refund") {
    return (
      <ReceiveForm
        key={open}
        state={state}
        formAction={formAction}
        mode={open}
        suggestedAmount={open === "receive" ? nextAmount : open === "refund" && cancelled ? Math.max(paid, 0) : 0}
        paid={paid}
        balance={balance}
        today={today}
        ownerId={ownerId}
        reservationId={reservationId}
        onCancel={() => setOpen(null)}
      />
    );
  }

  if (open === "plan") {
    return hasSchedule ? (
      <InstallmentForm
        action={installmentAction}
        suggestedAmount={Math.max(balance, 0)}
        suggestedDate={checkIn > today ? checkIn : today}
        defaultOpen
        onCancel={() => setOpen(null)}
      />
    ) : (
      <div className="animate-expand flex origin-top flex-col gap-3 rounded-2xl bg-canvas p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Combinar datas</p>
            <p className="text-sm text-ink-muted">Quanto e quando o hóspede vai pagar o que falta.</p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => setOpen(null)}>
            <X aria-hidden="true" />
          </Button>
        </div>
        <SplitPlanForm
          action={splitAction}
          total={total}
          paid={Math.max(paid, 0)}
          paidOn={firstPaidOn ?? undefined}
          checkIn={checkIn}
          today={today}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {state.status === "success" ? <FormAlert state={state} /> : null}
      {canReceive ? (
        <>
          <Button block onClick={() => setOpen("receive")} className="h-auto min-h-12 py-2.5 whitespace-normal">
            <Check aria-hidden="true" />
            Recebi os {formatCurrency(nextAmount)}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setOpen("other")}>
              <Plus aria-hidden="true" />
              Outro valor
            </Button>
            <Button variant="secondary" onClick={() => setOpen("plan")}>
              <CalendarClock aria-hidden="true" />
              Combinar datas
            </Button>
          </div>
        </>
      ) : null}
      {canRefund ? (
        <Button variant={canReceive ? "ghost" : "secondary"} block onClick={() => setOpen("refund")}>
          <Undo2 aria-hidden="true" />
          Devolvi dinheiro ao hóspede
        </Button>
      ) : null}
    </div>
  );
}
