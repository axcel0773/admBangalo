import "server-only";

import type { IsoDate } from "@/lib/dates";
import { isUuid } from "@/lib/ids";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createCommissionsRepository, type CommissionRow } from "./data/commissions.repository";
import type { Broker, CommissionInstallment } from "./domain";

export type { CommissionRow };

export async function commissionsRepository() {
  return createCommissionsRepository(await createSupabaseServerClient());
}

/** Corretores cadastrados, para sugerir no campo de nome. */
export async function listBrokers(): Promise<Broker[]> {
  return (await commissionsRepository()).listBrokers();
}

export async function getBroker(id: string): Promise<Broker | null> {
  return (await commissionsRepository()).findBroker(id);
}

/** Quantas reservas cada corretor tem (id do corretor → total). */
export async function countReservationsByBroker(): Promise<Map<string, number>> {
  return (await commissionsRepository()).countReservationsByBroker();
}

/** Comissões pagas entre `from` e `to` (entram nas despesas do mês). */
export async function listPaidCommissions(from: IsoDate, to: IsoDate): Promise<CommissionRow[]> {
  return (await commissionsRepository()).listPaidBetween(from, to);
}

/** Comissões ainda a pagar, de qualquer mês. */
export async function listPendingCommissions(): Promise<CommissionRow[]> {
  return (await commissionsRepository()).listPending();
}

/** Parcelas da comissão de uma reserva (com link do comprovante). */
export async function listCommissionInstallments(reservationId: string): Promise<CommissionInstallment[]> {
  if (!isUuid(reservationId)) return [];
  return (await commissionsRepository()).listInstallments(reservationId);
}
