import { MessageCircle, Trash2, Undo2 } from "lucide-react";

import { ActionForm } from "@/components/ui/action-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { InlineEdit } from "@/components/ui/inline-edit";
import { cn } from "@/lib/cn";
import { Money } from "@/components/ui/money";
import { Tip } from "@/components/ui/tip";
import { PAYMENT_METHOD_LABELS } from "@/features/billing/domain/payments";
import { whatsappUrl } from "@/features/guests/domain";
import { formatShortDate } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";

import { payCommission, removeCommission, saveCommission, unpayCommission } from "../actions";
import { describeCommissionShare, type Broker, type Commission } from "../domain";
import { AddCommission, CommissionEditForm, PayCommission } from "./commission-forms";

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

  const { paidOn } = commission;
  const paid = paidOn !== null;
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

      <div className="my-3 flex flex-wrap items-center gap-2">
        {paidOn ? (
          <Badge tone="success">
            Paga em {formatShortDate(paidOn)}
            {commission.method ? ` · ${PAYMENT_METHOD_LABELS[commission.method]}` : ""}
          </Badge>
        ) : (
          <Badge tone="warning">A pagar</Badge>
        )}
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

      {cancelled && !paid ? (
        <p className="bg-accent-soft text-accent-ink mb-3 rounded-xl px-3 py-2 text-sm">
          A reserva foi cancelada. Pague a comissão só se combinou isso com o corretor; se não,
          remova-a.
        </p>
      ) : null}

      {paid ? (
        <ActionForm action={unpayCommission.bind(null, reservationId)}>
          <ConfirmSubmit
            message="Voltar a comissão para “a pagar”? Ela sai das despesas do mês."
            confirmLabel="Desfazer"
            pendingLabel="Desfazendo…"
            triggerVariant="secondary"
          >
            <Undo2 aria-hidden="true" />
            Desfazer pagamento
          </ConfirmSubmit>
        </ActionForm>
      ) : (
        <PayCommission action={payCommission.bind(null, reservationId)} today={today} />
      )}
    </CardSection>
  );
}
