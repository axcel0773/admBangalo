import "server-only";

import type { IsoDate } from "@/lib/dates";
import { chunk } from "@/lib/search-params";
import { unwrapList } from "@/lib/supabase/result";
import type { DbClient } from "@/lib/supabase/server";

import type { ChaletRow, CommissionDueRow, PaymentRow, QuoteRow, ScheduleRow, StayRow } from "../domain/types";

/**
 * Acesso a dados do Painel. Só consultas — nenhuma regra de negócio.
 * O RLS garante que cada proprietário recebe apenas as próprias linhas.
 */
export function createDashboardRepository(db: DbClient) {
  return {
    async listActiveChalets(): Promise<ChaletRow[]> {
      const result = await db
        .from("chalets")
        .select("id, name, color, max_guests, base_nightly_rate, check_in_time, check_out_time, photo_path")
        .eq("active", true)
        .order("name");
      return unwrapList(result, "Listar bangalôs");
    },

    /** Orçamentos que vencem entre `from` e `to` (inclusive), do que vence primeiro. */
    async listQuotesExpiring(from: IsoDate, to: IsoDate): Promise<QuoteRow[]> {
      const result = await db
        .from("quotes")
        .select("id, guest_name, valid_until")
        .gte("valid_until", from)
        .lte("valid_until", to)
        .order("valid_until");
      return unwrapList(result, "Listar orçamentos a vencer");
    },

    /** Parcelas de comissão a pagar vencidas ou que vencem até `until`, com corretor e hóspede. */
    async listCommissionsDue(until: IsoDate): Promise<CommissionDueRow[]> {
      const due = unwrapList(
        await db
          .from("commission_installments")
          .select("reservation_id, amount, due_date")
          .is("paid_on", null)
          .lte("due_date", until)
          .order("due_date"),
        "Listar parcelas de comissão",
      );
      if (due.length === 0) return [];
      const reservations = unwrapList(
        await db
          .from("reservations")
          .select("id, broker_name, main_guest_id, status")
          .in("id", [...new Set(due.map((row) => row.reservation_id))]),
        "Listar comissões",
      ).filter((row) => row.status !== "cancelled" && row.broker_name);
      const guests = unwrapList(
        await db.from("guests").select("id, full_name").in("id", [...new Set(reservations.map((row) => row.main_guest_id))]),
        "Listar hóspedes",
      );
      const guestName = new Map(guests.map((guest) => [guest.id, guest.full_name]));
      const byId = new Map(reservations.map((row) => [row.id, row]));
      return due.flatMap((row) => {
        const reservation = byId.get(row.reservation_id);
        if (!reservation?.broker_name) return [];
        return [
          {
            reservation_id: row.reservation_id,
            broker_name: reservation.broker_name,
            guest_name: guestName.get(reservation.main_guest_id) ?? "Hóspede",
            amount: row.amount,
            due_date: row.due_date,
          },
        ];
      });
    },

    /** Quantos hóspedes (não removidos) o proprietário tem; só conta, não traz linhas. */
    async countGuests(): Promise<number> {
      const { count, error } = await db.from("guests").select("id", { count: "exact", head: true }).is("deleted_at", null);
      if (error) throw new Error("Não foi possível contar os hóspedes.");
      return count ?? 0;
    },

    /** Links temporários (1 h) das fotos de capa, por caminho. */
    async signPhotoUrls(paths: string[]): Promise<Record<string, string>> {
      if (paths.length === 0) return {};
      const { data } = await db.storage.from("chalet-photos").createSignedUrls(paths, 3600);
      const urls: Record<string, string> = {};
      for (const item of data ?? []) if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
      return urls;
    },

    /** Estadias que tocam o período [from, to] (inclusive). */
    async listStaysBetween(from: IsoDate, to: IsoDate): Promise<StayRow[]> {
      const result = await db
        .from("reservation_financials")
        .select(
          "reservation_id, chalet_id, chalet_name, main_guest_name, check_in, check_out, nights, guests_count, status, grand_total, paid_total, balance_due, payment_status",
        )
        .neq("status", "cancelled")
        .lte("check_in", to)
        .gte("check_out", from)
        .order("check_in");
      return unwrapList(result, "Listar estadias do período");
    },

    /** Todas as reservas com saldo (o total do Painel soma todas). */
    async listOpenBalances(): Promise<StayRow[]> {
      const result = await db
        .from("reservation_financials")
        .select(
          "reservation_id, chalet_id, chalet_name, main_guest_name, check_in, check_out, nights, guests_count, status, grand_total, paid_total, balance_due, payment_status",
        )
        .neq("status", "cancelled")
        .gt("balance_due", 0)
        .order("check_in");
      return unwrapList(result, "Listar saldos em aberto");
    },

    async listPaymentsBetween(from: IsoDate, to: IsoDate): Promise<PaymentRow[]> {
      const result = await db
        .from("payments")
        .select("amount, kind, method")
        .gte("paid_at", from)
        .lte("paid_at", to);
      return unwrapList(result, "Listar pagamentos do período");
    },

    async listUpcomingArrivals(after: IsoDate, limit: number): Promise<StayRow[]> {
      const result = await db
        .from("reservation_financials")
        .select(
          "reservation_id, chalet_id, chalet_name, main_guest_name, check_in, check_out, nights, guests_count, status, grand_total, paid_total, balance_due, payment_status",
        )
        .in("status", ["pending", "confirmed"])
        .gt("check_in", after)
        .order("check_in")
        .limit(limit);
      return unwrapList(result, "Listar próximas chegadas");
    },

    /** Parcelas previstas das reservas com saldo (para o vencimento do "A receber"). */
    /** Telefone do hóspede principal de cada reserva (para cobrar pelo WhatsApp). */
    async listGuestPhones(reservationIds: string[]): Promise<Map<string, string | null>> {
      const phones = new Map<string, string | null>();
      for (const ids of chunk(reservationIds, 100)) {
        const reservations = unwrapList(
          await db.from("reservations").select("id, main_guest_id").in("id", ids),
          "Listar hóspedes das reservas",
        );
        const guestIds = [...new Set(reservations.map((row) => row.main_guest_id))];
        const guests = guestIds.length
          ? unwrapList(await db.from("guests").select("id, phone").in("id", guestIds), "Listar telefones dos hóspedes")
          : [];
        const phoneByGuest = new Map(guests.map((guest) => [guest.id, guest.phone]));
        for (const row of reservations) phones.set(row.id, phoneByGuest.get(row.main_guest_id) ?? null);
      }
      return phones;
    },

    async listSchedulesFor(reservationIds: string[]): Promise<ScheduleRow[]> {
      if (reservationIds.length === 0) return [];
      const result = await db
        .from("payment_schedule")
        .select("id, reservation_id, description, amount, due_date")
        .in("reservation_id", reservationIds);
      return unwrapList(result, "Listar parcelas");
    },
  };
}

export type DashboardRepository = ReturnType<typeof createDashboardRepository>;
