import { z } from "zod";

import { phoneProblem } from "@/lib/masks";
import { todayIso } from "@/lib/dates";
import { checkbox, isoDate, money, optionalText, phone, requiredText } from "@/lib/validation";

export const COMMISSION_METHODS = [
  "pix",
  "cash",
  "credit_card",
  "debit_card",
  "bank_transfer",
  "platform",
  "other",
] as const;

const brokerName = z
  .string({ error: "Informe o nome do corretor" })
  .trim()
  .min(1, "Informe o nome do corretor")
  .max(80, "Nome do corretor tem no máximo 80 caracteres");

const amount = money("Comissão").refine(
  (value) => value > 0,
  "A comissão precisa ser maior que zero",
);

const method = z.enum(COMMISSION_METHODS, { message: "Escolha a forma de pagamento" });

/** Corretor e valor (adicionar ou corrigir pela tela da reserva). */
export const commissionSchema = z.object({ broker_name: brokerName, broker_phone: phone, amount });

export type CommissionInput = z.infer<typeof commissionSchema>;

/** Cadastro do corretor (Configurações › Corretores). */
export const brokerSchema = z.object({ name: requiredText("Nome", 80), phone });

export type BrokerInput = z.infer<typeof brokerSchema>;

/** Marcar a comissão como paga. */
export const commissionPaymentSchema = z.object({ paid_on: isoDate("Data"), method });

export type CommissionPaymentInput = z.infer<typeof commissionPaymentSchema>;

/**
 * Campos do passo Hóspedes da nova reserva. Interruptor desligado = sem comissão
 * (os demais campos são ignorados, mesmo que tenham sobrado preenchidos).
 */
export const newReservationCommissionFields = {
  has_commission: z
    .union([z.literal("on"), z.literal("true"), z.literal("false")])
    .optional()
    .transform((value) => value === "on" || value === "true"),
  broker_name: z.string().trim().max(80, "Nome do corretor tem no máximo 80 caracteres").optional(),
  broker_phone: z.string().trim().max(20).optional(),
  commission_amount: z.string().optional(),
  commission_status: z.enum(["pending", "paid"]).default("pending"),
  commission_paid_on: z.string().optional(),
  commission_method: z.string().optional(),
};

export interface NewReservationCommissionInput {
  has_commission: boolean;
  broker_name?: string;
  broker_phone?: string;
  commission_amount?: string;
  commission_status: "pending" | "paid";
  commission_paid_on?: string;
  commission_method?: string;
}

export interface CommissionPayload {
  broker_name: string;
  broker_phone: string | null;
  amount: number;
  paid_on: string | null;
  method: (typeof COMMISSION_METHODS)[number] | null;
}

/**
 * Valida a comissão da nova reserva (com `ctx`, dentro do superRefine) e devolve o que vai
 * para create_reservation, ou null quando não há comissão.
 */
export function resolveNewReservationCommission(
  input: NewReservationCommissionInput,
  ctx?: z.RefinementCtx,
): CommissionPayload | null {
  if (!input.has_commission) return null;

  const name = brokerName.safeParse(input.broker_name ?? "");
  if (!name.success)
    ctx?.addIssue({
      code: "custom",
      path: ["broker_name"],
      message: name.error.issues[0]?.message ?? "Informe o nome do corretor",
    });

  const phoneIssue = phoneProblem(input.broker_phone ?? "");
  if (phoneIssue) ctx?.addIssue({ code: "custom", path: ["broker_phone"], message: phoneIssue });

  const value = amount.safeParse(input.commission_amount ?? "");
  if (!value.success) {
    ctx?.addIssue({
      code: "custom",
      path: ["commission_amount"],
      message: value.error.issues[0]?.message ?? "Informe o valor da comissão",
    });
  }

  let paidOn: string | null = null;
  let paidMethod: CommissionPayload["method"] = null;
  if (input.commission_status === "paid") {
    const date = isoDate("Data do pagamento").safeParse(input.commission_paid_on ?? "");
    if (date.success) paidOn = date.data;
    else
      ctx?.addIssue({
        code: "custom",
        path: ["commission_paid_on"],
        message: "Informe a data do pagamento",
      });
    const chosen = method.safeParse(input.commission_method);
    if (chosen.success) paidMethod = chosen.data;
    else
      ctx?.addIssue({
        code: "custom",
        path: ["commission_method"],
        message: "Escolha a forma de pagamento",
      });
  }

  if (!name.success || !value.success || phoneIssue) return null;
  return {
    broker_name: name.data,
    broker_phone: input.broker_phone?.trim() || null,
    amount: value.data,
    paid_on: paidOn,
    method: paidMethod,
  };
}

/* ---------- Parcelas ---------- */

const planRow = z.object({
  amount: z.number().positive("Cada parcela precisa ser maior que zero").max(10_000_000),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
});

/** Plano das parcelas que faltam pagar (as pagas não mudam). Vem como JSON no campo `rows`. */
export const commissionPlanSchema = z.object({
  rows: z
    .string({ error: "Informe as parcelas" })
    .transform((value, ctx) => {
      try {
        return JSON.parse(value) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "Parcelas inválidas" });
        return z.NEVER;
      }
    })
    .pipe(z.array(planRow).min(1, "Informe ao menos uma parcela").max(24, "No máximo 24 parcelas")),
  /** "Só uma parte foi paga": parcela paga cujo valor é corrigido para baixo. */
  adjust_id: z.string().uuid("Parcela inválida").optional(),
  adjust_amount: z.preprocess(
    (value) => (value === "" || value === undefined ? undefined : Number(value)),
    z.number().positive("Informe quanto foi pago").optional(),
  ),
});

export type CommissionPlanInput = z.infer<typeof commissionPlanSchema>;

/** "Paguei" uma parcela: valor (até o da parcela), data, forma e comprovante opcional. */
export const installmentPaymentSchema = z.object({
  installment_id: z.string().uuid("Parcela inválida"),
  amount: money("Valor").refine((value) => value > 0, "O valor precisa ser maior que zero"),
  paid_on: isoDate("Data").refine((value) => value <= todayIso(), "Essa data ainda não chegou."),
  method,
  receipt_path: optionalText(300),
});

export type InstallmentPaymentInput = z.infer<typeof installmentPaymentSchema>;

/** Comprovante de uma parcela já paga: anexar, trocar ou tirar. */
export const installmentReceiptSchema = z.object({
  installment_id: z.string().uuid("Parcela inválida"),
  new_receipt_path: optionalText(300),
  remove_receipt: checkbox,
});

export type InstallmentReceiptInput = z.infer<typeof installmentReceiptSchema>;
