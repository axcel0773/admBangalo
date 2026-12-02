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

/* ---------- Parcelas da comissão ---------- */

/** Uma parcela da comissão (paga ou a pagar). */
export interface CommissionInstallment {
  id: string;
  position: number;
  amount: number;
  dueDate: string;
  /** Data em que foi paga; vazio = a pagar. */
  paidOn: string | null;
  method: Enums<"payment_method"> | null;
  receiptPath: string | null;
  /** Link temporário do comprovante. */
  receiptUrl: string | null;
}

const cents = (value: number) => Math.round(value * 100);
const fromCents = (value: number) => value / 100;

/** Quanto da comissão já foi pago e quanto falta (e se as parcelas somam a comissão). */
export function installmentTotals(total: number, items: Pick<CommissionInstallment, "amount" | "paidOn">[]) {
  const paid = items.filter((item) => item.paidOn).reduce((sum, item) => sum + cents(item.amount), 0);
  const all = items.reduce((sum, item) => sum + cents(item.amount), 0);
  return {
    paid: fromCents(paid),
    open: fromCents(Math.max(cents(total) - paid, 0)),
    /** Diferença entre a comissão e a soma das parcelas (0 = bate). */
    gap: fromCents(cents(total) - all),
  };
}

/** Linha do plano de parcelas (as que faltam pagar). */
export interface PlanRow {
  amount: number;
  dueDate: string;
}

/** Dinheiro do hóspede: o que já entrou e o que falta, com a data de cada parte. */
export interface GuestMoneyStep {
  date: string;
  amount: number;
}

/**
 * "Igual ao hóspede": a corretora recebe a mesma parte da comissão que o hóspede já pagou da
 * hospedagem. O que o hóspede paga vai primeiro para a hospedagem; taxas ficam por último.
 * Ex.: hospedagem 6.000, sinal 3.000 (50%) → 300 de 600; o resto na chegada → os outros 300.
 * O que já foi pago à corretora (`alreadyPaid`) sai das primeiras partes.
 */
export function guestShapedPlan(input: {
  commission: number;
  lodging: number;
  steps: GuestMoneyStep[];
  alreadyPaid: number;
  fallbackDate: string;
}): PlanRow[] {
  const total = cents(input.commission);
  const open = total - cents(input.alreadyPaid);
  if (open <= 0) return [];
  const lodging = cents(input.lodging);
  const steps = [...input.steps].filter((step) => step.amount > 0).sort((a, b) => a.date.localeCompare(b.date));
  if (lodging <= 0 || steps.length === 0) return [{ amount: fromCents(open), dueDate: input.fallbackDate }];

  const rows: { amount: number; dueDate: string }[] = [];
  let guestCum = 0;
  let commissionCum = 0;
  for (const step of steps) {
    guestCum += cents(step.amount);
    const share = Math.min(guestCum, lodging) / lodging;
    // Reais inteiros, menos quando a hospedagem fecha (aí vai o valor exato).
    const target = share >= 1 ? total : Math.round((total * share) / 100) * 100;
    const part = Math.min(target, total) - commissionCum;
    if (part > 0) {
      const last = rows.at(-1);
      if (last && last.dueDate === step.date) last.amount += part;
      else rows.push({ amount: part, dueDate: step.date });
      commissionCum += part;
    }
  }
  if (commissionCum < total) rows.push({ amount: total - commissionCum, dueDate: steps.at(-1)!.date });

  // Tira das primeiras parcelas o que já foi pago.
  let paid = cents(input.alreadyPaid);
  const result: PlanRow[] = [];
  for (const row of rows) {
    const take = Math.min(paid, row.amount);
    paid -= take;
    if (row.amount - take > 0) result.push({ amount: fromCents(row.amount - take), dueDate: row.dueDate });
  }
  return result;
}

/** Divide o que falta em `count` parcelas (reais inteiros; a primeira leva o resto), da 1ª data à última. */
export function evenPlan(open: number, count: number, firstDate: string, lastDate: string): PlanRow[] {
  const total = cents(open);
  if (total <= 0 || count < 1) return [];
  const base = Math.floor(total / count / 100) * 100;
  const span = Math.max(daysBetweenIso(firstDate, lastDate), 0);
  return Array.from({ length: count }, (_, index) => ({
    amount: fromCents(index === 0 ? total - base * (count - 1) : base),
    dueDate: count === 1 ? lastDate : addDaysIso(firstDate, Math.round((span * index) / (count - 1))),
  }));
}

function addDaysIso(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function daysBetweenIso(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000);
}
