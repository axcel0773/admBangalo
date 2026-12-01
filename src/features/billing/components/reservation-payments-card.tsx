import { Check, Hourglass, Paperclip, Trash2, X } from "lucide-react";
import Link from "next/link";

import { routes } from "@/components/layout/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { CardSection } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { InlineEdit } from "@/components/ui/inline-edit";
import { Money } from "@/components/ui/money";
import { Tip } from "@/components/ui/tip";
import { whatsappUrl } from "@/features/guests/domain";
import { roundMoney } from "@/features/reservations/domain";
import { daysBetween, formatShortDate, type IsoDate } from "@/lib/dates";
import { formatCurrency, pluralize } from "@/lib/format";
import { cn } from "@/lib/cn";

import {
  addInstallment,
  addSplitPlan,
  editInstallment,
  editPayment,
  registerPayment,
  removeInstallment,
  removePayment,
} from "../actions";
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS, signedAmount } from "../domain/payments";
import { pendingRows, unscheduledAmount, type InstallmentProgress, type PendingRow } from "../domain/schedule";
import type { PaymentWithReceipt, PixCharge } from "../services";
import { InstallmentEditForm } from "./installment-edit-form";
import { PaymentEditForm } from "./payment-edit-form";
import { PixCopy } from "./pix-copy";
import { ReceivePanel } from "./receive-panel";

interface ReservationPaymentsCardProps {
  reservationId: string;
  ownerId: string;
  total: number;
  paid: number;
  balance: number;
  cancelled: boolean;
  checkIn: IsoDate;
  today: IsoDate;
  payments: PaymentWithReceipt[];
  schedule: InstallmentProgress[];
  firstPaidOn: string | null;
  /** Pix do saldo inteiro e da próxima parcela. */
  pix: PixCharge | null;
  nextPix: (PixCharge & { installmentId: string }) | null;
  hasPixKey: boolean;
  guestName: string;
  guestPhone: string | null;
}

/** "29/12 · daqui a 29 dias", "hoje", "venceu há 3 dias". */
function whenLabel(row: PendingRow, today: IsoDate): string {
  const days = daysBetween(today, row.due_date);
  const date = formatShortDate(row.due_date);
  if (days === 0) return `${date} · hoje`;
  if (days > 0) return `${date} · daqui a ${pluralize(days, "dia", "dias")}`;
  return `${date} · venceu há ${pluralize(-days, "dia", "dias")}`;
}

function SubHeading({ children }: { children: string }) {
  return <h3 className="mt-1 text-xs font-bold tracking-wide text-ink-muted uppercase">{children}</h3>;
}

/**
 * Um cartão só para o dinheiro da reserva: quanto é, o que já entrou ("Já recebido", os
 * pagamentos) e o que falta ("Falta receber", as datas combinadas e o resto na chegada).
 */
export function ReservationPaymentsCard({
  reservationId,
  ownerId,
  total,
  paid,
  balance,
  cancelled,
  checkIn,
  today,
  payments,
  schedule,
  firstPaidOn,
  pix,
  nextPix,
  hasPixKey,
  guestName,
  guestPhone,
}: ReservationPaymentsCardProps) {
  const rows = cancelled ? [] : pendingRows({ schedule, balance, paid, checkIn, today });
  const first = rows[0] ?? null;
  const overScheduled = !cancelled && schedule.length > 0 && unscheduledAmount(schedule, total) < 0;
  const settled = !cancelled && balance <= 0;
  const overpaid = balance < 0;
  // Pix do primeiro valor a receber: o da parcela, se for ela; senão o do saldo inteiro.
  const charge = first && nextPix && first.installmentId === nextPix.installmentId ? nextPix : first ? pix : null;

  return (
    <CardSection title="Pagamentos" titleId="reservation-payments">
      {!cancelled ? (
        <Tip id="pagamentos-recebido" className="mb-3">
          “Já recebido” mostra só o dinheiro que entrou. Quando o hóspede pagar, toque em “Recebi”.
        </Tip>
      ) : null}

      <dl className="mb-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-canvas p-3">
        <div className="min-w-0">
          <dt className="text-xs text-ink-muted">Total</dt>
          <dd className="font-display text-lg font-semibold whitespace-nowrap">
            <Money value={total} whole />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-ink-muted">Recebido</dt>
          <dd className="font-display text-lg font-semibold whitespace-nowrap text-primary-ink">
            <Money value={paid} whole />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-ink-muted">{overpaid ? "Pago a mais" : "Falta"}</dt>
          <dd className={cn("font-display text-lg font-semibold whitespace-nowrap", balance > 0 ? "text-accent-ink" : "")}>
            <Money value={Math.abs(balance)} whole />
          </dd>
        </div>
      </dl>

      {cancelled ? (
        <p className="mb-3 rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent-ink">
          Reserva cancelada. Se devolveu dinheiro ao hóspede, registre em “Devolvi dinheiro ao hóspede”.
        </p>
      ) : null}

      <SubHeading>Já recebido</SubHeading>
      {payments.length === 0 ? (
        <p className="py-3 text-sm text-ink-muted">Nada recebido ainda.</p>
      ) : (
        <ul className="mb-2 divide-y divide-line">
          {payments.map((payment) => {
            const refund = payment.kind === "refund";
            return (
              <li key={payment.id} className="flex flex-col py-3">
                <InlineEdit
                  label={`lançamento de ${formatCurrency(payment.amount)}`}
                  rowClassName="flex items-center gap-3"
                  editor={
                    <PaymentEditForm
                      action={editPayment.bind(null, reservationId, payment.id)}
                      initial={{
                        kind: payment.kind,
                        method: payment.method,
                        amount: payment.amount,
                        paid_at: payment.paid_at,
                        notes: payment.notes,
                      }}
                      today={today}
                      ownerId={ownerId}
                      reservationId={reservationId}
                      receiptUrl={payment.receiptUrl}
                    />
                  }
                  trailing={
                    <ActionForm action={removePayment.bind(null, reservationId, payment.id)} className="contents">
                      <ConfirmSubmit
                        message={`Apagar o lançamento de ${formatCurrency(payment.amount)}?`}
                        confirmLabel="Apagar"
                        pendingLabel="Apagando…"
                        triggerSize="icon"
                        triggerLabel="Apagar lançamento"
                        block={false}
                        className="size-11 text-ink-muted md:size-9"
                      >
                        <Trash2 aria-hidden="true" />
                      </ConfirmSubmit>
                    </ActionForm>
                  }
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-xl",
                      refund ? "bg-accent-soft text-accent-ink" : "bg-primary-soft text-primary-ink",
                    )}
                  >
                    <Check className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{PAYMENT_KIND_LABELS[payment.kind]}</span>
                    <span className="block text-xs break-words text-ink-muted">
                      {PAYMENT_METHOD_LABELS[payment.method]} · {formatShortDate(payment.paid_at)}
                      {payment.notes ? ` · ${payment.notes}` : ""}
                    </span>
                    {payment.receiptUrl ? (
                      <a
                        href={payment.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary-ink underline-offset-2 hover:underline"
                      >
                        <Paperclip className="size-3.5" aria-hidden="true" />
                        Ver comprovante
                      </a>
                    ) : null}
                  </span>
                  <Money value={signedAmount(payment)} tone={refund ? "pending" : "positive"} className="text-[15px] font-bold" />
                </InlineEdit>
              </li>
            );
          })}
        </ul>
      )}

      {!cancelled ? (
        <>
          <SubHeading>Falta receber</SubHeading>
          {rows.length === 0 ? (
            <p className="mb-3 py-3 text-sm font-semibold text-primary-ink">Reserva quitada. Não falta mais nada.</p>
          ) : (
            <ul className="mb-3 divide-y divide-line">
              {rows.map((row) => {
                const content = (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-xl",
                        row.overdue ? "bg-danger-soft text-danger-ink" : "bg-accent-soft text-accent-ink",
                      )}
                    >
                      <Hourglass className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{row.description}</span>
                      <span className={cn("block text-xs", row.overdue ? "font-semibold text-danger-ink" : "text-ink-muted")}>
                        {whenLabel(row, today)}
                      </span>
                    </span>
                    <span className="text-[15px] font-bold tabular-nums">{formatCurrency(row.amount)}</span>
                  </>
                );
                const installment = row.installmentId
                  ? schedule.find((item) => item.id === row.installmentId)
                  : undefined;
                return (
                  <li key={row.installmentId ?? "chegada"} className="flex flex-col py-3">
                    {installment ? (
                      <InlineEdit
                        label={installment.description}
                        rowClassName="flex items-center gap-3"
                        editor={
                          <InstallmentEditForm
                            action={editInstallment.bind(null, reservationId, installment.id)}
                            initial={{
                              description: installment.description,
                              amount: installment.amount,
                              due_date: installment.due_date,
                            }}
                            covered={installment.covered}
                          />
                        }
                        trailing={
                          <ActionForm action={removeInstallment.bind(null, reservationId, installment.id)} className="contents">
                            <ConfirmSubmit
                              message={`Tirar a data combinada “${installment.description}”? O valor volta para “na chegada”.`}
                              confirmLabel="Tirar"
                              pendingLabel="Tirando…"
                              triggerSize="icon"
                              triggerLabel={`Tirar ${installment.description}`}
                              block={false}
                              className="size-11 text-ink-muted md:size-9"
                            >
                              <X aria-hidden="true" />
                            </ConfirmSubmit>
                          </ActionForm>
                        }
                      >
                        {content}
                      </InlineEdit>
                    ) : (
                      <div className="flex items-center gap-3">{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {overScheduled ? (
            <p className="mb-3 rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent-ink">
              As datas combinadas somam mais que o total ({formatCurrency(roundMoney(total))}). Confira os valores no lápis.
            </p>
          ) : null}
        </>
      ) : null}

      <ReceivePanel
        registerAction={registerPayment.bind(null, reservationId)}
        splitAction={addSplitPlan.bind(null, reservationId)}
        installmentAction={addInstallment.bind(null, reservationId)}
        nextAmount={first?.amount ?? Math.max(balance, 0)}
        total={total}
        paid={paid}
        balance={balance}
        cancelled={cancelled}
        hasSchedule={schedule.length > 0}
        checkIn={checkIn}
        today={today}
        firstPaidOn={firstPaidOn}
        ownerId={ownerId}
        reservationId={reservationId}
      />

      {charge && !settled ? (
        <details className="group mt-3">
          <summary className="cursor-pointer list-none rounded-xl text-sm font-semibold text-primary-ink [&::-webkit-details-marker]:hidden">
            Cobrar {formatCurrency(charge.amount)} por Pix
          </summary>
          <div className="mt-2 rounded-2xl bg-primary-strong p-3">
            <PixCopy
              payload={charge.payload}
              whatsappHref={whatsappUrl(
                guestPhone,
                `Olá, ${guestName.split(" ")[0]}! O valor a pagar da sua reserva é ${formatCurrency(charge.amount)}. ` +
                  `Segue o Pix copia e cola:\n\n${charge.payload}`,
              )}
            />
          </div>
        </details>
      ) : !cancelled && balance > 0 && !hasPixKey ? (
        <Link href={routes.profile} className="mt-3 block text-xs text-primary-ink underline-offset-2 hover:underline">
          Cadastre sua chave Pix no perfil para cobrar com um toque.
        </Link>
      ) : null}
    </CardSection>
  );
}
