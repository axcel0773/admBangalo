import { z } from "zod";

import { todayIso } from "@/lib/dates";
import { checkbox, integer, isoDate, money, optionalText, requiredText } from "@/lib/validation";

import { parseReading } from "./domain/meter";
import { isSplitCount } from "./domain/schedule";

/** Leitura opcional do medidor: vazio = ainda não anotada. */
const reading = (label: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((raw, ctx) => {
      if (!raw) return null;
      const value = parseReading(raw);
      if (value === null) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${label} inválida` });
        return z.NEVER;
      }
      return value;
    });

export const meterReadingSchema = z
  .object({
    meter_start: reading("Leitura de entrada"),
    meter_end: reading("Leitura de saída"),
  })
  .superRefine((input, ctx) => {
    if (input.meter_end !== null && input.meter_start === null) {
      ctx.addIssue({
        code: "custom",
        path: ["meter_start"],
        message: "Anote a leitura de entrada primeiro",
      });
    }
    if (
      input.meter_start !== null &&
      input.meter_end !== null &&
      input.meter_end < input.meter_start
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["meter_end"],
        message: "A leitura de saída é menor que a de entrada",
      });
    }
  });

export type MeterReadingInput = z.infer<typeof meterReadingSchema>;

/** Taxa (limpeza, pet, outra) ou item quebrado/consumo lançado na reserva (energia tem formulário próprio). */
export const extraChargeSchema = z.object({
  description: requiredText("Descrição", 80),
  kind: z.enum(["cleaning", "pet", "other", "item"], { message: "Escolha o tipo" }),
  unit_amount: money("Valor").refine((value) => value > 0, "Informe um valor maior que zero"),
  quantity: integer("Quantidade", 1, 99),
});

export type ExtraChargeInput = z.infer<typeof extraChargeSchema>;

export const FUTURE_PAYMENT_MESSAGE =
  "Essa data ainda não chegou. Registre só quando o dinheiro entrar; para anotar quando ele vai pagar, use “Combinar datas”.";

export const paymentSchema = z.object({
  kind: z.enum(["deposit", "installment", "balance", "refund"], { message: "Escolha o tipo" }),
  method: z.enum(
    ["pix", "cash", "credit_card", "debit_card", "bank_transfer", "platform", "other"],
    {
      message: "Escolha a forma de pagamento",
    },
  ),
  amount: money("Valor"),
  // Só o que já entrou: data futura é combinado, não pagamento (vai em "Combinar datas").
  paid_at: isoDate("Data").refine((value) => value <= todayIso(), FUTURE_PAYMENT_MESSAGE),
  notes: optionalText(200),
  /** Caminho do comprovante já enviado ao Storage pelo navegador (opcional). */
  receipt_path: optionalText(300),
});

export type PaymentInput = z.infer<typeof paymentSchema>;

/**
 * Edição de um lançamento: os mesmos campos, mais o comprovante (anexar depois, trocar ou
 * tirar). `new_receipt_path` vem do navegador; vazio = não mexe no comprovante.
 */
export const paymentEditSchema = paymentSchema.omit({ receipt_path: true }).extend({
  new_receipt_path: optionalText(300),
  remove_receipt: checkbox,
});

export type PaymentEditFormInput = z.infer<typeof paymentEditSchema>;

/** O que vai para a tabela na edição (sem os campos de controle do comprovante). */
export type PaymentEditInput = Omit<PaymentEditFormInput, "new_receipt_path" | "remove_receipt"> & {
  receipt_path?: string | null;
};

export const installmentSchema = z.object({
  description: requiredText("Descrição", 60),
  amount: money("Valor").refine((value) => value > 0, "Informe um valor maior que zero"),
  due_date: isoDate("Vencimento"),
});

export type InstallmentInput = z.infer<typeof installmentSchema>;

/** Dividir o total da reserva em 2, 3 ou 4 parcelas, com ou sem valores redondos. */
export const splitPlanSchema = z.object({
  count: z.coerce
    .number({ error: "Escolha em quantas vezes" })
    .int()
    .refine(isSplitCount, "Escolha 2, 3 ou 4 vezes"),
  whole_reais: checkbox,
});
