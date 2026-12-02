import { Check, Hourglass, MessageCircle, Paperclip, Trash2, Undo2 } from "lucide-react";

import { ActionForm } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { InlineEdit } from "@/components/ui/inline-edit";
import { cn } from "@/lib/cn";
import { Money } from "@/components/ui/money";
import { Tip } from "@/components/ui/tip";
import { PAYMENT_METHOD_LABELS } from "@/features/billing/domain/payments";
import { whatsappUrl } from "@/features/guests/domain";
import { daysBetween, formatShortDate } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";

import {
  payCommissionInstallment,
  removeCommission,
  saveCommission,
  saveCommissionInstallmentReceipt,
  saveCommissionPlan,
  unpayCommissionInstallment,
} from "../actions";
import {
  describeCommissionShare,
  installmentTotals,
  type Broker,
  type Commission,
  type CommissionInstallment,
  type GuestMoneyStep,
} from "../domain";
import { AddCommission, CommissionEditForm } from "./commission-forms";
import { CommissionPlanEditor, InstallmentReceiptForm, PayInstallment } from "./commission-installments";

interface CommissionCardProps {
  reservationId: string;
  commission: Commission | null;
  /** Hospedagem da reserva, sem taxas (base da porcentagem e dos atalhos). */
  lodging: number;
  /** Taxas da reserva (só aparecem na conta como "não entram"). */
  chargesTotal: number;
  cancelled: boolean;
  brokers: Broker[];
  today: string;
  /** Parcelas da comissão (pagas e a pagar). */
  installments: CommissionInstallment[];
  /** Dinheiro do hóspede (pagamentos e o que falta), base do "Igual ao hóspede". */
  guest: { lodging: number; steps: GuestMoneyStep[] };
  checkIn: string;
  ownerId: string;
}

/** "29/12 · vence hoje", "· venceu há 3 dias", "· daqui a 5 dias". */
function dueLabel(dueDate: string, today: string): string {
  const days = daysBetween(today, dueDate);
  if (days === 0) return `${formatShortDate(dueDate)} · vence hoje`;
  if (days < 0) return `${formatShortDate(dueDate)} · venceu há ${-days} ${-days === 1 ? "dia" : "dias"}`;
  return `${formatShortDate(dueDate)} · daqui a ${days} ${days === 1 ? "dia" : "dias"}`;
}

/** Comissão do corretor na tela da reserva: adicionar, editar, marcar paga ou desfazer. */
export function CommissionCard({
  reservationId,
  commission,
  lodging,
  chargesTotal,
  cancelled,
  brokers,
  today,
  installments,
  guest,
  checkIn,
  ownerId,
}: CommissionCardProps) {
  const save = saveCommission.bind(null, reservationId);

  if (!commission) {
    return (
      <CardSection title="Comissão do corretor" titleId="reservation-commission">
        <Tip id="corretor" className="mb-3">
          Se um corretor trouxe o hóspede, registre a comissão. Quando você pagar, ela entra nas
          despesas do mês.
        </Tip>
        <p className="text-ink-muted pb-3 text-sm">Sem corretor nesta reserva.</p>
        <AddCommission
          action={save}
          brokers={brokers}
          lodging={lodging}
          chargesTotal={chargesTotal}
        />
      </CardSection>
    );
  }

  const totals = installmentTotals(commission.amount, installments);
  const paid = totals.paid > 0;
  const single = installments.length <= 1;
  const share = describeCommissionShare(commission.amount, lodging);
  const firstName = commission.brokerName.trim().split(/\s+/)[0] ?? commission.brokerName;
  const whatsapp = whatsappUrl(
    commission.brokerPhone,
    `Olá, ${commission.brokerName}! Sobre a comissão da reserva: ${formatCurrency(commission.amount)}.`,
  );

  return (
    <CardSection title="Comissão do corretor" titleId="reservation-commission">
      <div className="flex flex-col">
        <InlineEdit
          label={`comissão de ${formatCurrency(commission.amount)}`}
          rowClassName="flex flex-wrap items-center gap-x-3 gap-y-2"
          editor={
            <CommissionEditForm
              action={save}
              brokers={brokers}
              lodging={lodging}
              chargesTotal={chargesTotal}
              initial={{
                brokerName: commission.brokerName,
                brokerPhone: commission.brokerPhone,
                amount: commission.amount,
              }}
            />
          }
          trailing={
            <ActionForm action={removeCommission.bind(null, reservationId)} className="contents">
              <ConfirmSubmit
                message={
                  paid
                    ? `Remover a comissão de ${formatCurrency(commission.amount)}? Ela sai também das despesas do mês.`
                    : `Remover a comissão de ${formatCurrency(commission.amount)}?`
                }
                confirmLabel="Remover"
                pendingLabel="Removendo…"
                triggerSize="icon"
                triggerLabel="Remover comissão"
                block={false}
                className="text-ink-muted size-11 md:size-9"
              >
                <Trash2 aria-hidden="true" />
              </ConfirmSubmit>
            </ActionForm>
          }
        >
          <span className="flex min-w-0 basis-full items-center gap-3">
            <Avatar name={commission.brokerName} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">
                {commission.brokerName}
              </span>
              {share || commission.brokerPhone ? (
                <span className="text-ink-muted block text-[13px] break-words">
                  {share}
                  {share && commission.brokerPhone ? " · " : null}
                  {commission.brokerPhone ? (
                    <span className="whitespace-nowrap">{commission.brokerPhone}</span>
                  ) : null}
                </span>
              ) : null}
            </span>
          </span>
          <Money value={commission.amount} className="font-display flex-1 text-lg font-semibold" />
        </InlineEdit>
      </div>

      <dl className="bg-canvas my-3 grid grid-cols-3 gap-1.5 rounded-2xl p-3">
        <div className="min-w-0">
          <dt className="text-ink-muted text-xs">Comissão</dt>
          <dd className="font-display text-lg font-semibold whitespace-nowrap">
            <Money value={commission.amount} whole />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-ink-muted text-xs">Pago</dt>
          <dd className="font-display text-primary-ink text-lg font-semibold whitespace-nowrap">
            <Money value={totals.paid} whole />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-ink-muted text-xs">Falta</dt>
          <dd className={cn("font-display text-lg font-semibold whitespace-nowrap", totals.open > 0 && "text-accent-ink")}>
            <Money value={totals.open} whole />
          </dd>
        </div>
      </dl>

      {totals.gap !== 0 ? (
        <p className="bg-accent-soft text-accent-ink mb-3 rounded-xl px-3 py-2 text-sm">
          As parcelas somam {formatCurrency(commission.amount - totals.gap)}, mas a comissão é{" "}
          {formatCurrency(commission.amount)}. Toque em “Mudar parcelas” para acertar.
        </p>
      ) : null}

      <h3 className="text-ink-muted mt-1 text-xs font-bold tracking-wide uppercase">
        {single ? "Pagamento" : "Parcelas"}
      </h3>
      <ul className="mb-3 divide-y divide-line">
        {installments.map((item, index) => {
          const label = single ? "parcela única" : `${index + 1}ª parcela`;
          const title = single ? "Parcela única" : `${index + 1}ª parcela`;
          if (item.paidOn) {
            return (
              <li key={item.id} className="flex flex-col py-3">
                <InlineEdit
                  label={`comprovante da ${label}`}
                  rowClassName="flex items-center gap-3"
                  editor={
                    <InstallmentReceiptForm
                      action={saveCommissionInstallmentReceipt.bind(null, reservationId)}
                      installmentId={item.id}
                      receiptUrl={item.receiptUrl}
                      ownerId={ownerId}
                      reservationId={reservationId}
                    />
                  }
                  trailing={
                    <ActionForm action={unpayCommissionInstallment.bind(null, reservationId, item.id)} className="contents">
                      <ConfirmSubmit
                        message={`Voltar a ${label} de ${formatCurrency(item.amount)} para “a pagar”? Ela sai das despesas do mês.`}
                        confirmLabel="Desfazer"
                        pendingLabel="Desfazendo…"
                        triggerSize="icon"
                        triggerLabel={`Desfazer pagamento da ${label}`}
                        block={false}
                        className="text-ink-muted size-11 md:size-9"
                      >
                        <Undo2 aria-hidden="true" />
                      </ConfirmSubmit>
                    </ActionForm>
                  }
                >
                  <span aria-hidden="true" className="bg-primary-soft text-primary-ink grid size-9 shrink-0 place-items-center rounded-xl">
                    <Check className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{title}</span>
                    <span className="text-ink-muted block text-xs">
                      <span className="text-ink font-semibold md:hidden">{formatCurrency(item.amount)} · </span>
                      paga em {formatShortDate(item.paidOn)}
                      {item.method ? ` · ${PAYMENT_METHOD_LABELS[item.method]}` : ""}
                    </span>
                    {item.receiptUrl ? (
                      <a
                        href={item.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary-ink relative z-10 mt-1 inline-flex items-center gap-1 text-xs font-semibold underline-offset-2 hover:underline"
                      >
                        <Paperclip className="size-3.5" aria-hidden="true" />
                        Ver comprovante
                      </a>
                    ) : null}
                  </span>
                  <Money value={item.amount} className="hidden text-[15px] font-bold md:block" />
                </InlineEdit>
              </li>
            );
          }
          const late = item.dueDate < today;
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-xl",
                  late ? "bg-danger-soft text-danger-ink" : "bg-accent-soft text-accent-ink",
                )}
              >
                <Hourglass className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{title}</span>
                <span className={cn("block text-xs", late ? "text-danger-ink font-semibold" : "text-ink-muted")}>
                  {dueLabel(item.dueDate, today)}
                </span>
              </span>
              <Money value={item.amount} className="text-[15px] font-bold" />
              <PayInstallment
                action={payCommissionInstallment.bind(null, reservationId)}
                installmentId={item.id}
                amount={item.amount}
                label={label}
                today={today}
                ownerId={ownerId}
                reservationId={reservationId}
              />
            </li>
          );
        })}
      </ul>

      <div className="mb-3">
        <CommissionPlanEditor
          action={saveCommissionPlan.bind(null, reservationId)}
          total={commission.amount}
          paid={totals.paid}
          paidCount={installments.filter((item) => item.paidOn).length}
          current={installments.filter((item) => !item.paidOn).map((item) => ({ amount: item.amount, dueDate: item.dueDate }))}
          guest={guest}
          lastPaid={(() => {
            const paidItems = installments.filter((item) => item.paidOn);
            const last = paidItems.at(-1);
            if (!last) return null;
            const index = installments.indexOf(last);
            return { id: last.id, amount: last.amount, label: single ? "parcela única" : `${index + 1}ª parcela` };
          })()}
          checkIn={checkIn}
          today={today}
          brokerFirstName={firstName}
          firstTime={single}
        />
      </div>

      {whatsapp ? (
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          className={cn(
            buttonVariants({ variant: "soft", block: true }),
            "mb-3 min-w-0 text-center whitespace-normal",
          )}
          aria-label={`Falar com ${commission.brokerName} no WhatsApp`}
        >
          <MessageCircle aria-hidden="true" />
          Falar com {firstName} no WhatsApp
        </a>
      ) : null}

      {cancelled && totals.open > 0 ? (
        <p className="bg-accent-soft text-accent-ink mb-3 rounded-xl px-3 py-2 text-sm">
          A reserva foi cancelada. Pague a comissão só se combinou isso com o corretor; se não,
          remova-a.
        </p>
      ) : null}

    </CardSection>
  );
}
