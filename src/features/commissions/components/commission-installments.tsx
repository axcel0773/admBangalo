"use client";

import { CalendarClock, Check, ExternalLink, Paperclip, Plus, X } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { useCloseInlineEdit } from "@/components/ui/inline-edit";
import { SubmitButton } from "@/components/ui/submit-button";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/features/billing/domain/payments";
import { ReceiptField } from "@/features/billing/components/receipt-field";
import { cn } from "@/lib/cn";
import { fieldError, idleFormState, valueOf, type FormState } from "@/lib/forms";
import { formatCurrency, formatMoneyInput } from "@/lib/format";
import { moneyProblem } from "@/lib/masks";
import { parseMoney } from "@/lib/money";

import { evenPlan, guestShapedPlan, type GuestMoneyStep, type PlanRow } from "../domain";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

/** Fecha quando a ação devolve sucesso (uma vez por resposta). */
function useOnSuccess(state: FormState, done: () => void) {
  const handled = useRef(state);
  const doneRef = useRef(done);
  useEffect(() => {
    doneRef.current = done;
  });
  useEffect(() => {
    if (state === handled.current) return;
    handled.current = state;
    if (state.status === "success") doneRef.current();
  }, [state]);
}

const chipClass = cn(
  "inline-flex min-h-11 items-center rounded-full border border-line-strong px-4 text-sm font-semibold text-ink-soft transition-[color,background-color,border-color,transform] duration-200 active:scale-95",
  "aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary-ink",
);

const cents = (value: number) => Math.round(value * 100);

/** Formas de pagar a corretora (sem "plataforma"). */
const METHODS = (Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).filter((method) => method !== "platform");

/* ---------- Dividir em parcelas ---------- */

type Preset = "guest" | "once" | "2" | "3";

let draftKey = 0;
/** Chave estável de cada linha do editor (só para o React). */
function nextDraftKey(): number {
  draftKey += 1;
  return draftKey;
}

interface DraftRow {
  key: number;
  amount: string;
  dueDate: string;
}

interface CommissionPlanEditorProps {
  action: Action;
  /** Comissão inteira e o que já foi pago (as pagas não mudam). */
  total: number;
  paid: number;
  paidCount: number;
  /** Parcelas em aberto hoje (o ponto de partida). */
  current: PlanRow[];
  /** Dinheiro do hóspede (para "Igual ao hóspede"); null = sem hóspede pagando ainda. */
  guest: { lodging: number; steps: GuestMoneyStep[] };
  /** Última parcela paga (pode ter o valor corrigido: "só uma parte foi paga"). */
  lastPaid: { id: string; amount: number; label: string } | null;
  checkIn: string;
  today: string;
  brokerFirstName: string;
  /** true = ainda não foi dividida (uma parcela só). */
  firstTime: boolean;
}

/** Botão "Dividir em parcelas" / "Mudar parcelas" e o editor das parcelas que faltam pagar. */
export function CommissionPlanEditor(props: CommissionPlanEditorProps) {
  const { action, total, paid, paidCount, current, guest, lastPaid, checkIn, today, brokerFirstName, firstTime } = props;
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(action, idleFormState);
  useOnSuccess(state, () => setOpen(false));

  // "Só uma parte foi paga": corrige o valor da última parcela paga.
  const [fixing, setFixing] = useState(false);
  const [fixValue, setFixValue] = useState("");
  const fixAmount = fixing && lastPaid ? parseMoney(fixValue) : null;
  const fixValid = fixAmount !== null && fixAmount > 0 && fixAmount < lastPaid!.amount;
  const effectivePaid = fixValid ? Math.round((paid - lastPaid!.amount + fixAmount!) * 100) / 100 : paid;
  const remaining = Math.max(total - effectivePaid, 0);
  const guestPlan = guestShapedPlan({
    commission: total,
    lodging: guest.lodging,
    steps: guest.steps,
    alreadyPaid: effectivePaid,
    fallbackDate: checkIn,
  });
  const toDraft = (rows: PlanRow[]): DraftRow[] =>
    rows.map((row) => ({ key: nextDraftKey(), amount: formatMoneyInput(row.amount), dueDate: row.dueDate }));
  const [preset, setPreset] = useState<Preset | null>(null);
  const [rows, setRows] = useState<DraftRow[]>(() => toDraft(current));

  const lastDate = checkIn > today ? checkIn : today;
  function choose(next: Preset) {
    setPreset(next);
    if (next === "guest") setRows(toDraft(guestPlan));
    else if (next === "once") setRows(toDraft(evenPlan(remaining, 1, today, lastDate)));
    else setRows(toDraft(evenPlan(remaining, Number(next), today, lastDate)));
  }

  const parsed = rows.map((row) => parseMoney(row.amount) ?? 0);
  const sum = parsed.reduce((acc, value) => acc + cents(value), 0);
  const gap = (cents(remaining) - sum) / 100;
  const ready = (!fixing || fixValid) && rows.length > 0 && gap === 0 && parsed.every((value) => value > 0) && rows.every((row) => row.dueDate);
  const payload = JSON.stringify(rows.map((row, index) => ({ amount: parsed[index], due_date: row.dueDate })));

  function update(key: number, change: Partial<DraftRow>) {
    setPreset(null);
    setRows((list) => list.map((row) => (row.key === key ? { ...row, ...change } : row)));
  }

  function fixLast() {
    setRows((list) => {
      if (list.length === 0) return list;
      const last = list.at(-1)!;
      const value = (parseMoney(last.amount) ?? 0) + gap;
      return [...list.slice(0, -1), { ...last, amount: formatMoneyInput(Math.max(value, 0)) }];
    });
  }

  if (!open) {
    return (
      <div className="flex flex-col gap-2">
        {state.status === "success" ? <FormAlert state={state} /> : null}
        <Button
          variant="secondary"
          block
          onClick={() => {
            setRows(toDraft(current));
            setPreset(null);
            setFixing(false);
            setFixValue("");
            setOpen(true);
          }}
        >
          <CalendarClock aria-hidden="true" />
          {firstTime ? "Dividir em parcelas" : "Mudar parcelas"}
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="animate-expand bg-canvas flex origin-top flex-col gap-3 rounded-2xl p-3" noValidate>
      <div>
        <p className="text-sm font-semibold">Parcelas da comissão</p>
        <p className="text-ink-muted text-sm">
          {effectivePaid > 0
            ? `Já pagos ${formatCurrency(effectivePaid)} de ${formatCurrency(total)}. Divida os ${formatCurrency(remaining)} que faltam para ${brokerFirstName}.`
            : `Comissão de ${formatCurrency(total)} para ${brokerFirstName}. Em quantas vezes?`}
        </p>
      </div>
      <FormAlert state={state} />
      <input type="hidden" name="rows" value={payload} />
      {fixing && fixValid && lastPaid ? (
        <>
          <input type="hidden" name="adjust_id" value={lastPaid.id} />
          <input type="hidden" name="adjust_amount" value={String(fixAmount)} />
        </>
      ) : null}

      {lastPaid ? (
        fixing ? (
          <div className="bg-surface flex flex-col gap-2 rounded-xl p-3">
            <Field
              label={`Quanto foi pago de fato na ${lastPaid.label}? (R$)`}
              name="adjust_amount_input"
              inputMode="decimal"
              mask="money"
              value={fixValue}
              onChange={(event) => {
                const next = event.target.value;
                setFixValue(next);
                const value = parseMoney(next);
                if (value !== null && value > 0 && value < lastPaid.amount) {
                  const left = Math.max(total - (paid - lastPaid.amount + value), 0);
                  setPreset(null);
                  setRows(toDraft(evenPlan(left, 1, today, lastDate)));
                }
              }}
              validate={(text) => {
                const value = parseMoney(text);
                if (value === null || value <= 0) return "Informe quanto foi pago.";
                return value >= lastPaid.amount ? `Precisa ser menos que ${formatCurrency(lastPaid.amount)}.` : null;
              }}
              hint={`Hoje está ${formatCurrency(lastPaid.amount)} como pago. O resto volta para "a pagar".`}
            />
            <Button
              variant="ghost"
              onClick={() => {
                setFixing(false);
                setFixValue("");
                setRows(toDraft(current));
              }}
            >
              Não, o valor pago está certo
            </Button>
          </div>
        ) : remaining === 0 ? (
          <div className="bg-accent-soft text-accent-ink flex flex-col gap-2 rounded-xl px-3 py-2.5 text-sm">
            <p>
              <b className="block">Toda a comissão está marcada como paga.</b>
              Se só uma parte foi paga, corrija o valor e divida o resto.
            </p>
            <Button variant="secondary" onClick={() => setFixing(true)} className="h-auto min-h-11 py-2 whitespace-normal">
              Só uma parte foi paga
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setFixing(true)}
            className="text-primary-ink self-start text-sm font-semibold underline-offset-2 hover:underline"
          >
            O valor pago está errado? Corrigir
          </button>
        )
      ) : null}

      {remaining > 0 ? (
        <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Atalhos de parcelas">
        {guestPlan.length > 0 ? (
          <button type="button" aria-pressed={preset === "guest"} onClick={() => choose("guest")} className={chipClass}>
            Igual ao hóspede
          </button>
        ) : null}
        <button type="button" aria-pressed={preset === "once"} onClick={() => choose("once")} className={chipClass}>
          De uma vez
        </button>
        <button type="button" aria-pressed={preset === "2"} onClick={() => choose("2")} className={chipClass}>
          2 vezes
        </button>
        <button type="button" aria-pressed={preset === "3"} onClick={() => choose("3")} className={chipClass}>
          3 vezes
        </button>
      </div>
      {preset === "guest" ? (
        <p className="text-ink-muted -mt-1 text-xs">
          A corretora recebe a mesma parte que o hóspede paga da hospedagem, nas mesmas datas. As taxas não entram.
        </p>
      ) : null}

      <ol className="flex flex-col gap-2">
        {rows.map((row, index) => (
          <li key={row.key} className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1.2fr)_auto] items-end gap-2">
            <span className="text-ink-muted pb-3 text-sm font-bold">{paidCount + index + 1}ª</span>
            <Field
              label="Valor (R$)"
              name={`amount_${row.key}`}
              inputMode="decimal"
              mask="money"
              value={row.amount}
              onChange={(event) => update(row.key, { amount: event.target.value })}
              validate={(value) => moneyProblem(value, { required: true, positive: true })}
            />
            <Field
              label="Data"
              name={`due_${row.key}`}
              type="date"
              value={row.dueDate}
              onChange={(event) => update(row.key, { dueDate: event.target.value })}
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Tirar a ${paidCount + index + 1}ª parcela`}
              disabled={rows.length === 1}
              onClick={() => {
                setPreset(null);
                setRows((list) => list.filter((item) => item.key !== row.key));
              }}
              className="mb-0.5"
            >
              <X aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ol>

      <Button
        variant="secondary"
        disabled={rows.length + paidCount >= 24}
        onClick={() => {
          setPreset(null);
          setRows((list) => [...list, { key: nextDraftKey(), amount: gap > 0 ? formatMoneyInput(gap) : "", dueDate: lastDate }]);
        }}
      >
        <Plus aria-hidden="true" />
        Mais uma parcela
      </Button>

      {gap === 0 ? (
        <p className="bg-primary-soft text-primary-ink flex justify-between rounded-xl px-3 py-2 text-sm font-semibold">
          <span>Soma das parcelas</span>
          <span>
            {formatCurrency(sum / 100)} de {formatCurrency(remaining)} ✓
          </span>
        </p>
      ) : (
        <div className="bg-accent-soft text-accent-ink flex flex-col gap-2 rounded-xl px-3 py-2.5 text-sm">
          <p>
            <b className="block">{gap > 0 ? `Faltam ${formatCurrency(gap)}` : `Sobram ${formatCurrency(-gap)}`}</b>
            A soma das parcelas ({formatCurrency(sum / 100)}) precisa dar {formatCurrency(remaining)}.
          </p>
          <Button variant="secondary" onClick={fixLast} className="h-auto min-h-11 py-2 whitespace-normal">
            {gap > 0 ? `Pôr ${formatCurrency(gap)} na última parcela` : `Tirar ${formatCurrency(-gap)} da última parcela`}
          </Button>
        </div>
      )}

        </>
      ) : null}

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <SubmitButton className="flex-1" pendingLabel="Salvando…" disabled={!ready}>
          <Check aria-hidden="true" />
          Salvar
        </SubmitButton>
      </div>
    </form>
  );
}

/* ---------- "Paguei" uma parcela ---------- */

interface PayInstallmentProps {
  action: Action;
  installmentId: string;
  amount: number;
  label: string;
  today: string;
  ownerId: string;
  reservationId: string;
}

/** Botão "Paguei" de uma parcela em aberto; abre valor, forma, data e comprovante já preenchidos. */
export function PayInstallment({ action, installmentId, amount, label, today, ownerId, reservationId }: PayInstallmentProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(action, idleFormState);
  const [uploading, setUploading] = useState(false);
  useOnSuccess(state, () => setOpen(false));
  const [method, setMethod] = useState<PaymentMethod>("pix");
  const [value, setValue] = useState(formatMoneyInput(amount));

  if (!open) {
    return (
      <Button size="sm" onClick={() => setOpen(true)} className="shrink-0" aria-label={`Paguei a ${label}`}>
        <Check aria-hidden="true" />
        Paguei
      </Button>
    );
  }

  return (
    <form action={formAction} className="animate-expand bg-canvas mt-2 flex basis-full origin-top flex-col gap-3 rounded-2xl p-3" noValidate>
      <p className="text-sm font-semibold">Paguei a {label}</p>
      <FormAlert state={state} />
      <input type="hidden" name="installment_id" value={installmentId} />
      <input type="hidden" name="method" value={method} />
      <Field
        label="Valor (R$)"
        name="amount"
        inputMode="decimal"
        mask="money"
        value={valueOf(state, "amount", value)}
        onChange={(event) => setValue(event.target.value)}
        validate={(text) => {
          const problem = moneyProblem(text, { required: true, positive: true });
          if (problem) return problem;
          return (parseMoney(text) ?? 0) > amount + 0.001 ? `A parcela é de ${formatCurrency(amount)}.` : null;
        }}
        hint={(parseMoney(value) ?? amount) < amount ? "O que faltar vira outra parcela a pagar." : undefined}
        required
        error={fieldError(state, "amount")}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-ink-soft mb-2 text-sm font-semibold">Como pagou?</legend>
        <div className="flex flex-wrap gap-2">
          {METHODS.map((option) => (
            <button key={option} type="button" aria-pressed={method === option} onClick={() => setMethod(option)} className={chipClass}>
              {PAYMENT_METHOD_LABELS[option]}
            </button>
          ))}
        </div>
      </fieldset>
      <Field
        label="Quando pagou"
        name="paid_on"
        type="date"
        defaultValue={valueOf(state, "paid_on", today)}
        max={today}
        validate={(text) => (text > today ? "Essa data ainda não chegou." : null)}
        required
        error={fieldError(state, "paid_on")}
      />
      <ReceiptField ownerId={ownerId} reservationId={reservationId} onUploadingChange={setUploading} />
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <SubmitButton className="flex-1" pendingLabel="Salvando…" disabled={uploading}>
          Confirmar
        </SubmitButton>
      </div>
    </form>
  );
}

/* ---------- Comprovante de uma parcela paga (lápis) ---------- */

interface InstallmentReceiptFormProps {
  action: Action;
  installmentId: string;
  receiptUrl: string | null;
  ownerId: string;
  reservationId: string;
}

/** Ver, anexar depois, trocar ou tirar o comprovante de uma parcela já paga. */
export function InstallmentReceiptForm({ action, installmentId, receiptUrl, ownerId, reservationId }: InstallmentReceiptFormProps) {
  const close = useCloseInlineEdit();
  const [state, formAction] = useActionState(action, idleFormState);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  useOnSuccess(state, close);

  return (
    <form action={formAction} className="bg-canvas flex flex-col gap-3 rounded-2xl p-3" noValidate>
      <p className="text-ink-muted text-xs font-semibold">Comprovante da parcela</p>
      <FormAlert state={state} />
      <input type="hidden" name="installment_id" value={installmentId} />
      {receiptUrl ? (
        <>
          <a
            href={receiptUrl}
            target="_blank"
            rel="noreferrer"
            className="text-primary-ink inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold underline-offset-2 hover:underline"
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
          <label className="text-ink-soft flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="remove_receipt"
              checked={removing}
              onChange={(event) => setRemoving(event.target.checked)}
              className="size-5"
            />
            Tirar este comprovante
          </label>
        </>
      ) : (
        <ReceiptField
          ownerId={ownerId}
          reservationId={reservationId}
          onUploadingChange={setUploading}
          name="new_receipt_path"
          label="Comprovante"
          emptyText="Anexar foto ou PDF"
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
