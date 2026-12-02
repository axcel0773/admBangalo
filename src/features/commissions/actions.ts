"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { routes } from "@/components/layout/navigation";
import { requireOwner } from "@/features/auth/session";
import { isOwnReceiptPath } from "@/features/billing/domain/receipts";
import { attempt } from "@/lib/actions";
import { formatCurrency } from "@/lib/format";
import {
  errorFormState,
  formDataToObject,
  invalidFormState,
  submittedValues,
  type FormState,
} from "@/lib/forms";
import { assertIds, INVALID_ID_MESSAGE, isUuid } from "@/lib/ids";
import { MutationError } from "@/lib/supabase/errors";

import { findBrokerByName } from "./domain";
import {
  brokerSchema,
  commissionPlanSchema,
  commissionSchema,
  installmentPaymentSchema,
  installmentReceiptSchema,
} from "./schemas";
import { commissionsRepository } from "./services";

/** A comissão aparece na reserva, nas despesas e no lucro do Financeiro. */
function refresh() {
  revalidatePath("/", "layout");
}

async function run(
  formData: FormData,
  task: () => Promise<void>,
  success: string,
): Promise<FormState> {
  try {
    await task();
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }
  refresh();
  return { status: "success", message: success };
}

/** Adiciona ou corrige corretor e valor. Use com `.bind(null, reservationId)`. */
export async function saveCommission(
  reservationId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(reservationId)) return errorFormState(INVALID_ID_MESSAGE, formData);
  const parsed = commissionSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);
  return run(
    formData,
    async () => (await commissionsRepository()).save(reservationId, parsed.data),
    "Comissão salva.",
  );
}

/** Salva as parcelas que faltam pagar. Use com `.bind(null, reservationId)`. */
export async function saveCommissionPlan(
  reservationId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(reservationId)) return errorFormState(INVALID_ID_MESSAGE, formData);
  const parsed = commissionPlanSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);
  const count = parsed.data.rows.length;
  return run(
    formData,
    async () => {
      const { rows, adjust_id: adjustId, adjust_amount: adjustAmount } = parsed.data;
      await (await commissionsRepository()).replaceOpen(
        reservationId,
        rows,
        adjustId && adjustAmount ? { id: adjustId, amount: adjustAmount } : undefined,
      );
    },
    count === 1 ? "Parcela da comissão salva." : `${count} parcelas da comissão salvas.`,
  );
}

/** "Paguei" uma parcela (valor, data, forma e comprovante). Use com `.bind(null, reservationId)`. */
export async function payCommissionInstallment(
  reservationId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(reservationId)) return errorFormState(INVALID_ID_MESSAGE, formData);
  const parsed = installmentPaymentSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);
  if (parsed.data.receipt_path) {
    const owner = await requireOwner();
    if (!isOwnReceiptPath(parsed.data.receipt_path, owner.id, reservationId)) {
      return errorFormState("Comprovante inválido. Envie o arquivo de novo.", formData);
    }
  }
  return run(
    formData,
    async () => (await commissionsRepository()).payInstallment(reservationId, parsed.data),
    `Parcela de ${formatCurrency(parsed.data.amount)} paga.`,
  );
}

/** Volta uma parcela para "a pagar". Use com `.bind(null, reservationId, installmentId)`. */
export async function unpayCommissionInstallment(reservationId: string, installmentId: string): Promise<FormState> {
  return attempt(async () => {
    assertIds(reservationId, installmentId);
    await (await commissionsRepository()).unpayInstallment(reservationId, installmentId);
    refresh();
  });
}

/** Anexa, troca ou tira o comprovante de uma parcela paga. Use com `.bind(null, reservationId)`. */
export async function saveCommissionInstallmentReceipt(
  reservationId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(reservationId)) return errorFormState(INVALID_ID_MESSAGE, formData);
  const parsed = installmentReceiptSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);
  const { installment_id: id, new_receipt_path: next, remove_receipt: remove } = parsed.data;
  if (next) {
    const owner = await requireOwner();
    if (!isOwnReceiptPath(next, owner.id, reservationId)) {
      return errorFormState("Comprovante inválido. Envie o arquivo de novo.", formData);
    }
  }
  if (!next && !remove) return { status: "success", message: "Nada mudou." };
  return run(
    formData,
    async () => (await commissionsRepository()).setInstallmentReceipt(reservationId, id, next ?? null),
    next ? "Comprovante anexado." : "Comprovante removido.",
  );
}

/** Tira a comissão da reserva. Use com `.bind(null, reservationId)`. */
export async function removeCommission(reservationId: string): Promise<FormState> {
  return attempt(async () => {
    assertIds(reservationId);
    await (await commissionsRepository()).remove(reservationId);
    refresh();
  });
}

async function saveBroker(id: string | null, formData: FormData): Promise<FormState> {
  const parsed = brokerSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);

  try {
    const repo = await commissionsRepository();
    if (findBrokerByName(await repo.listBrokers(), parsed.data.name, id ?? undefined)) {
      return {
        status: "error",
        message: "Confira os campos destacados.",
        fieldErrors: { name: "Já existe um corretor com esse nome." },
        values: submittedValues(formData),
      };
    }
    if (id) await repo.updateBroker(id, parsed.data);
    else await repo.createBroker(parsed.data);
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  refresh();
  redirect(routes.brokers);
}

export async function createBroker(_prev: FormState, formData: FormData): Promise<FormState> {
  return saveBroker(null, formData);
}

/** Use com `.bind(null, id)` na página de edição. */
export async function updateBroker(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(id)) return errorFormState(INVALID_ID_MESSAGE, formData);
  return saveBroker(id, formData);
}

/** Exclui o corretor. Use com `.bind(null, id)`. As reservas mantêm o nome e perdem só o vínculo. */
export async function deleteBroker(id: string): Promise<FormState> {
  return attempt(async () => {
    assertIds(id);
    await (await commissionsRepository()).deleteBroker(id);
    refresh();
    redirect(routes.brokers);
  });
}
