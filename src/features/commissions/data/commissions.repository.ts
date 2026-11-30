import "server-only";

import type { IsoDate } from "@/lib/dates";
import { MutationError, assertMutation } from "@/lib/supabase/errors";
import { unwrap, unwrapList } from "@/lib/supabase/result";
import type { DbClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

import { findBrokerByName, type Broker } from "../domain";
import type { BrokerInput, CommissionInput, CommissionPaymentInput } from "../schemas";

/** Comissão de uma reserva, com o que as listas mostram. */
export type CommissionRow = Pick<
  Tables<"reservations">,
  | "id"
  | "check_in"
  | "status"
  | "broker_name"
  | "commission_amount"
  | "commission_paid_on"
  | "commission_method"
> & { guest_name: string };

const ROW_COLUMNS =
  "id, check_in, status, main_guest_id, broker_name, commission_amount, commission_paid_on, commission_method";

export function createCommissionsRepository(db: DbClient) {
  /** Junta o nome do hóspede responsável a cada linha (uma consulta para todas). */
  async function withGuestNames(
    rows: (Omit<CommissionRow, "guest_name"> & { main_guest_id: string })[],
  ): Promise<CommissionRow[]> {
    if (rows.length === 0) return [];
    const ids = [...new Set(rows.map((row) => row.main_guest_id))];
    const guests = unwrapList(
      await db.from("guests").select("id, full_name").in("id", ids),
      "Listar hóspedes",
    );
    const names = new Map(guests.map((guest) => [guest.id, guest.full_name]));
    return rows.map(({ main_guest_id, ...row }) => ({
      ...row,
      guest_name: names.get(main_guest_id) ?? "Hóspede",
    }));
  }

  /** Atualiza só as colunas da comissão; confere que a reserva existe (e é do dono, pelo RLS). */
  async function update(
    reservationId: string,
    changes: Partial<
      Pick<
        Tables<"reservations">,
        | "broker_id"
        | "broker_name"
        | "commission_amount"
        | "commission_paid_on"
        | "commission_method"
      >
    >,
    failure: string,
  ): Promise<void> {
    const result = await db
      .from("reservations")
      .update(changes)
      .eq("id", reservationId)
      .select("id");
    assertMutation(result, failure);
    if (!result.data || result.data.length === 0)
      throw new MutationError("Reserva não encontrada.");
  }

  return {
    /** Corretores do dono, em ordem alfabética. */
    async listBrokers(): Promise<Broker[]> {
      const result = await db.from("brokers").select("id, name, phone").order("name");
      return unwrapList(result, "Listar corretores");
    },

    async findBroker(id: string): Promise<Broker | null> {
      const result = await db.from("brokers").select("id, name, phone").eq("id", id).maybeSingle();
      if (result.error) return unwrap(result, "Buscar corretor");
      return result.data;
    },

    /** Acha pelo nome (sem diferenciar maiúsculas) ou cria; telefone novo substitui, vazio não apaga. */
    async upsertBroker(name: string, phone: string | null): Promise<string> {
      const result = await db.from("brokers").select("id, name, phone").order("name");
      const found = findBrokerByName(unwrapList(result, "Listar corretores"), name);
      if (found) {
        if (phone && phone !== found.phone) {
          assertMutation(
            await db.from("brokers").update({ phone }).eq("id", found.id),
            "Não foi possível salvar o telefone do corretor.",
          );
        }
        return found.id;
      }
      const created = await db.from("brokers").insert({ name, phone }).select("id").single();
      assertMutation(created, "Não foi possível cadastrar o corretor.");
      if (!created.data) throw new MutationError("Não foi possível cadastrar o corretor.");
      return created.data.id;
    },

    async createBroker(input: BrokerInput): Promise<void> {
      assertMutation(
        await db.from("brokers").insert(input),
        "Não foi possível cadastrar o corretor.",
      );
    },

    async updateBroker(id: string, input: BrokerInput): Promise<void> {
      const old = await this.findBroker(id);
      if (!old) throw new MutationError("Corretor não encontrado.");
      const result = await db.from("brokers").update(input).eq("id", id).select("id");
      assertMutation(result, "Não foi possível salvar o corretor.");
      if (!result.data || result.data.length === 0)
        throw new MutationError("Corretor não encontrado.");
      // As reservas guardam o nome do momento; ao corrigir o cadastro, o nome nelas acompanha.
      const renamed = await db
        .from("reservations")
        .update({ broker_name: input.name })
        .eq("broker_id", id);
      if (renamed.error) {
        // Desfaz o cadastro para não ficar com nomes diferentes entre o corretor e as reservas.
        await db.from("brokers").update({ name: old.name, phone: old.phone }).eq("id", id);
        throw new MutationError("Não foi possível atualizar o nome nas reservas.");
      }
    },

    /** As reservas ficam sem o vínculo (broker_id nulo) mas mantêm o nome. */
    async deleteBroker(id: string): Promise<void> {
      const result = await db.from("brokers").delete().eq("id", id).select("id");
      assertMutation(result, "Não foi possível excluir o corretor.");
      if (!result.data || result.data.length === 0)
        throw new MutationError("Corretor não encontrado.");
    },

    /** Quantas reservas cada corretor tem (id do corretor → total). */
    async countReservationsByBroker(): Promise<Map<string, number>> {
      const result = await db.from("reservations").select("broker_id").not("broker_id", "is", null);
      const counts = new Map<string, number>();
      for (const row of unwrapList(result, "Contar reservas por corretor")) {
        if (row.broker_id) counts.set(row.broker_id, (counts.get(row.broker_id) ?? 0) + 1);
      }
      return counts;
    },

    async save(reservationId: string, input: CommissionInput): Promise<void> {
      const brokerId = await this.upsertBroker(input.broker_name, input.broker_phone);
      await update(
        reservationId,
        { broker_id: brokerId, broker_name: input.broker_name, commission_amount: input.amount },
        "Não foi possível salvar a comissão.",
      );
    },

    async markPaid(reservationId: string, input: CommissionPaymentInput): Promise<void> {
      const { data, error } = await db
        .from("reservations")
        .select("commission_amount")
        .eq("id", reservationId)
        .maybeSingle();
      if (error || !data) throw new MutationError("Reserva não encontrada.");
      if (data.commission_amount === null)
        throw new MutationError("Esta reserva não tem comissão.");
      await update(
        reservationId,
        { commission_paid_on: input.paid_on, commission_method: input.method },
        "Não foi possível marcar a comissão como paga.",
      );
    },

    async markUnpaid(reservationId: string): Promise<void> {
      await update(
        reservationId,
        { commission_paid_on: null, commission_method: null },
        "Não foi possível desfazer o pagamento.",
      );
    },

    async remove(reservationId: string): Promise<void> {
      await update(
        reservationId,
        {
          broker_id: null,
          broker_name: null,
          commission_amount: null,
          commission_paid_on: null,
          commission_method: null,
        },
        "Não foi possível remover a comissão.",
      );
    },

    /** Comissões pagas no período (entram nas despesas do mês em que foram pagas). */
    async listPaidBetween(from: IsoDate, to: IsoDate): Promise<CommissionRow[]> {
      const result = await db
        .from("reservations")
        .select(ROW_COLUMNS)
        .gte("commission_paid_on", from)
        .lte("commission_paid_on", to)
        .order("commission_paid_on", { ascending: false });
      return withGuestNames(unwrapList(result, "Listar comissões pagas"));
    },

    /** Comissões ainda a pagar, de qualquer mês. */
    async listPending(): Promise<CommissionRow[]> {
      const result = await db
        .from("reservations")
        .select(ROW_COLUMNS)
        .not("commission_amount", "is", null)
        .is("commission_paid_on", null)
        .order("check_in", { ascending: true });
      return withGuestNames(unwrapList(result, "Listar comissões a pagar"));
    },
  };
}
