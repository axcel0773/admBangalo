import type { Enums, Tables } from "@/types/database";

/** Comissão do corretor que trouxe o hóspede (no máximo uma por reserva). */
export interface Commission {
  /** Corretor cadastrado (pode faltar em comissões antigas). */
  brokerId: string | null;
  brokerName: string;
  /** WhatsApp guardado no cadastro do corretor. */
  brokerPhone: string | null;
  amount: number;
  /** Data em que foi paga; vazio = a pagar. */
  paidOn: string | null;
  method: Enums<"payment_method"> | null;
}

export type CommissionColumns = Pick<
  Tables<"reservations">,
  "broker_id" | "broker_name" | "commission_amount" | "commission_paid_on" | "commission_method"
>;

/** Atalhos de porcentagem oferecidos ao digitar a comissão. */
export const COMMISSION_PERCENTS = [5, 10, 15] as const;

export function commissionOf(row: CommissionColumns, phone?: string | null): Commission | null {
  if (!row.broker_name || row.commission_amount === null) return null;
  return {
    brokerId: row.broker_id,
    brokerName: row.broker_name,
    brokerPhone: phone ?? null,
    amount: row.commission_amount,
    paidOn: row.commission_paid_on,
    method: row.commission_method,
  };
}

/** Valor da comissão para `percent`% da hospedagem, em reais inteiros (sem centavos quebrados). */
export function commissionForPercent(lodging: number, percent: number): number {
  if (!(lodging > 0) || !(percent > 0)) return 0;
  return Math.round((lodging * percent) / 100);
}

/** "10% da hospedagem", "7,5% da hospedagem"; nada quando não há hospedagem para comparar. */
export function describeCommissionShare(amount: number, lodging: number): string | null {
  if (!(lodging > 0) || !(amount > 0)) return null;
  const percent = Math.round((amount / lodging) * 1000) / 10;
  return `${percent.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% da hospedagem`;
}

export interface Broker {
  id: string;
  name: string;
  phone: string | null;
}

/** Corretor já cadastrado com esse nome (sem diferenciar maiúsculas e espaços). */
export function findBrokerByName(
  brokers: Broker[],
  name: string,
  exceptId?: string,
): Broker | null {
  const key = name.trim().toLocaleLowerCase("pt-BR");
  if (!key) return null;
  return (
    brokers.find((b) => b.id !== exceptId && b.name.trim().toLocaleLowerCase("pt-BR") === key) ??
    null
  );
}

/**
 * Telefone do corretor ao digitar o nome. Preenche sozinho (com o telefone do corretor salvo)
 * só se o campo estava vazio ou já tinha sido preenchido sozinho; se o nome deixa de bater
 * com um corretor, limpa o que foi preenchido sozinho. Nunca mexe no que a usuária digitou.
 */
export function phoneForBrokerName(
  brokers: Broker[],
  name: string,
  phone: string,
  autoFilled: boolean,
): { phone: string; autoFilled: boolean } {
  const found = findBrokerByName(brokers, name);
  const replaceable = autoFilled || phone.trim() === "";
  if (found && replaceable) return { phone: found.phone ?? "", autoFilled: Boolean(found.phone) };
  if (!found && autoFilled) return { phone: "", autoFilled: false };
  return { phone, autoFilled };
}

/** Soma das comissões (em centavos certos). */
export function totalCommissions(rows: { commission_amount: number | null }[]): number {
  const cents = rows.reduce((sum, row) => sum + Math.round((row.commission_amount ?? 0) * 100), 0);
  return cents / 100;
}
