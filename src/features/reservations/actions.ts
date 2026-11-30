"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { paths, routes } from "@/components/layout/navigation";
import { markQuoteAccepted } from "@/features/quotes/services";
import { attempt } from "@/lib/actions";
import { errorFormState, formDataToObject, invalidFormState, type FormState } from "@/lib/forms";
import { assertIds } from "@/lib/ids";
import { MutationError } from "@/lib/supabase/errors";

import { canTransition, timestampsFor } from "./domain/status";
import { changeMainGuestSchema, newReservationSchema, statusChangeSchema, toCreateReservationPayload } from "./schemas";
import { reservationsRepository } from "./services";

export async function createReservation(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newReservationSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);

  let reservationId: string;
  try {
    reservationId = await (await reservationsRepository()).create(toCreateReservationPayload(parsed.data));
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  // Reserva nascida de um orçamento: ele passa a "aceito".
  if (parsed.data.quote_id) await markQuoteAccepted(parsed.data.quote_id);

  // Painel, calendário, listas e ficha do hóspede mudam com uma reserva nova.
  revalidatePath("/", "layout");
  redirect(paths.reservation(reservationId));
}

/** Exclui a reserva (só sem dinheiro registrado) e volta para a lista. Use com `.bind(null, id)`. */
export async function deleteReservation(id: string): Promise<FormState> {
  return attempt(async () => {
    assertIds(id);
    await (await reservationsRepository()).remove(id);
    revalidatePath("/", "layout");
    redirect(routes.reservations);
  });
}

/** Botões de status da reserva. Use com `.bind(null, id, "checked_in")`. */
export async function changeReservationStatus(id: string, next: string): Promise<FormState> {
  return attempt(async () => {
    assertIds(id);
    const parsed = statusChangeSchema.safeParse(next);
    if (!parsed.success) throw new MutationError("Status inválido.");
    const target = parsed.data;
    const repo = await reservationsRepository();

    const current = await repo.findStatus(id);
    if (!current || !canTransition(current, target)) {
      throw new MutationError("Esta mudança de status não é permitida agora.");
    }

    await repo.updateStatus(id, { status: target, ...timestampsFor(target) });
    revalidatePath("/", "layout");
  });
}

/**
 * Troca o responsável da reserva sem apagá-la (pagamentos, taxas e comissão ficam).
 * Use com `.bind(null, id)`.
 */
export async function changeMainGuest(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  assertIds(id);
  const parsed = changeMainGuestSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);
  const input = parsed.data;

  try {
    await (await reservationsRepository()).changeMainGuest({
      reservationId: id,
      guestId: input.guest_mode === "existing" ? (input.main_guest_id ?? null) : null,
      newGuest:
        input.guest_mode === "new"
          ? { full_name: input.new_guest_name ?? "", phone: input.new_guest_phone, document: input.new_guest_document }
          : null,
      keepPrevious: input.keep_previous === "yes",
    });
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  revalidatePath("/", "layout");
  return { status: "success", message: "Pronto. O responsável da reserva foi trocado." };
}
