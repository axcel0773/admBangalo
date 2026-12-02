import "server-only";

import type { IsoDate } from "@/lib/dates";
import { MutationError, assertMutation } from "@/lib/supabase/errors";
import { unwrap, unwrapList } from "@/lib/supabase/result";
import type { DbClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

import { findBrokerByName, type Broker, type CommissionInstallment } from "../domain";
import type { BrokerInput, CommissionInput, InstallmentPaymentInput } from "../schemas";

const RECEIPTS_BUCKET = "receipts";
const RECEIPT_LINK_SECONDS = 60 * 60;
const cents = (value: number) => Math.round(value * 100);

/** Parcela paga no período, com o que a lista de despesas mostra. */
export type PaidInstallmentRow = CommissionRow & { installment_id: string };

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

    /**
     * Parcelas de comissão pagas no período (cada uma entra nas despesas do mês em que foi paga).
     * Volta no formato da lista: `commission_amount` = valor da parcela, `commission_paid_on` = data dela.
     */
    async listPaidBetween(from: IsoDate, to: IsoDate): Promise<PaidInstallmentRow[]> {
      const paid = unwrapList(
        await db
          .from("commission_installments")
          .select("id, reservation_id, amount, paid_on, method")
          .gte("paid_on", from)
          .lte("paid_on", to)
          .order("paid_on", { ascending: false }),
        "Listar comissões pagas",
      );
      if (paid.length === 0) return [];
      const reservations = await withGuestNames(
        unwrapList(
          await db
            .from("reservations")
            .select(ROW_COLUMNS)
            .in("id", [...new Set(paid.map((row) => row.reservation_id))]),
          "Listar comissões pagas",
        ),
      );
      const byId = new Map(reservations.map((row) => [row.id, row]));
      return paid.flatMap((row) => {
        const reservation = byId.get(row.reservation_id);
        if (!reservation) return [];
        return [
          {
            ...reservation,
            installment_id: row.id,
            commission_amount: row.amount,
            commission_paid_on: row.paid_on,
            commission_method: row.method,
          },
        ];
      });
    },

    // ---- Parcelas ------------------------------------------------------------

    /** Parcelas da comissão da reserva, com link do comprovante. */
    async listInstallments(reservationId: string): Promise<CommissionInstallment[]> {
      const rows = unwrapList(
        await db
          .from("commission_installments")
          .select("id, position, amount, due_date, paid_on, method, receipt_path")
          .eq("reservation_id", reservationId)
          .order("position")
          .order("due_date"),
        "Listar parcelas da comissão",
      );
      const paths = rows.map((row) => row.receipt_path).filter((path): path is string => Boolean(path));
      const links = new Map<string, string>();
      if (paths.length > 0) {
        const { data } = await db.storage.from(RECEIPTS_BUCKET).createSignedUrls(paths, RECEIPT_LINK_SECONDS);
        for (const item of data ?? []) if (item.path && item.signedUrl) links.set(item.path, item.signedUrl);
      }
      return rows.map((row) => ({
        id: row.id,
        position: row.position,
        amount: row.amount,
        dueDate: row.due_date,
        paidOn: row.paid_on,
        method: row.method,
        receiptPath: row.receipt_path,
        receiptUrl: row.receipt_path ? (links.get(row.receipt_path) ?? null) : null,
      }));
    },

    /**
     * Troca as parcelas que faltam pagar pelo plano novo. As pagas ficam como estão; o plano
     * mais o que já foi pago precisa dar a comissão. Insere as novas antes de apagar as antigas.
     */
    async replaceOpen(
      reservationId: string,
      rows: { amount: number; due_date: string }[],
      adjust?: { id: string; amount: number },
    ): Promise<void> {
      const reservation = await db
        .from("reservations")
        .select("commission_amount")
        .eq("id", reservationId)
        .maybeSingle();
      if (reservation.error || !reservation.data) throw new MutationError("Reserva não encontrada.");
      const total = reservation.data.commission_amount;
      if (total === null) throw new MutationError("Esta reserva não tem comissão.");

      const current = unwrapList(
        await db.from("commission_installments").select("id, amount, paid_on").eq("reservation_id", reservationId),
        "Listar parcelas da comissão",
      );
      const paid = current.filter((row) => row.paid_on);
      if (adjust) {
        const target = paid.find((row) => row.id === adjust.id);
        if (!target) throw new MutationError("Parcela paga não encontrada.");
        if (!(adjust.amount > 0) || cents(adjust.amount) >= cents(target.amount)) {
          throw new MutationError("O valor pago precisa ser menor que o que estava anotado.");
        }
      }
      const paidAmount = (row: { id: string; amount: number }) =>
        adjust && row.id === adjust.id ? cents(adjust.amount) : cents(row.amount);
      const sum = paid.reduce((acc, row) => acc + paidAmount(row), 0) + rows.reduce((acc, row) => acc + cents(row.amount), 0);
      if (sum !== cents(total)) {
        const diff = (cents(total) - sum) / 100;
        throw new MutationError(
          diff > 0
            ? `Faltam ${diff.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} para as parcelas darem a comissão.`
            : `As parcelas passam da comissão em ${(-diff).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.`,
        );
      }

      if (adjust) {
        assertMutation(
          await db.from("commission_installments").update({ amount: adjust.amount }).eq("id", adjust.id),
          "Não foi possível corrigir o valor pago.",
        );
      }
      const inserted = await db.from("commission_installments").insert(
        rows.map((row, index) => ({
          reservation_id: reservationId,
          position: paid.length + index + 1,
          amount: row.amount,
          due_date: row.due_date,
        })),
      );
      assertMutation(inserted, "Não foi possível salvar as parcelas.");
      const open = current.filter((row) => !row.paid_on).map((row) => row.id);
      if (open.length > 0) {
        assertMutation(
          await db.from("commission_installments").delete().in("id", open),
          "Não foi possível trocar as parcelas.",
        );
      }
    },

    /** Marca a parcela como paga. Valor menor que a parcela: a diferença vira outra parcela a pagar. */
    async payInstallment(reservationId: string, input: InstallmentPaymentInput): Promise<void> {
      const found = await db
        .from("commission_installments")
        .select("id, amount, due_date, paid_on")
        .eq("id", input.installment_id)
        .eq("reservation_id", reservationId)
        .maybeSingle();
      if (found.error || !found.data) throw new MutationError("Parcela não encontrada.");
      if (found.data.paid_on) throw new MutationError("Esta parcela já está paga.");
      const rest = cents(found.data.amount) - cents(input.amount);
      if (rest < 0) throw new MutationError("O valor passa da parcela. Ajuste as parcelas antes.");

      const updated = await db
        .from("commission_installments")
        .update({
          amount: input.amount,
          paid_on: input.paid_on,
          method: input.method,
          receipt_path: input.receipt_path ?? null,
        })
        .eq("id", input.installment_id)
        .select("id");
      assertMutation(updated, "Não foi possível marcar a parcela como paga.");

      if (rest > 0) {
        const last = unwrapList(
          await db.from("commission_installments").select("position").eq("reservation_id", reservationId),
          "Listar parcelas da comissão",
        ).reduce((max, row) => Math.max(max, row.position), 0);
        assertMutation(
          await db.from("commission_installments").insert({
            reservation_id: reservationId,
            position: Math.min(last + 1, 24),
            amount: rest / 100,
            due_date: found.data.due_date,
          }),
          "Não foi possível guardar o restante da parcela.",
        );
      }
    },

    /** Volta a parcela para "a pagar" e apaga o comprovante dela. */
    async unpayInstallment(reservationId: string, installmentId: string): Promise<void> {
      const found = await db
        .from("commission_installments")
        .select("receipt_path")
        .eq("id", installmentId)
        .eq("reservation_id", reservationId)
        .maybeSingle();
      if (found.error || !found.data) throw new MutationError("Parcela não encontrada.");
      assertMutation(
        await db
          .from("commission_installments")
          .update({ paid_on: null, method: null, receipt_path: null })
          .eq("id", installmentId),
        "Não foi possível desfazer o pagamento.",
      );
      if (found.data.receipt_path) await db.storage.from(RECEIPTS_BUCKET).remove([found.data.receipt_path]);
    },

    /** Anexa, troca (`path`) ou tira (`null`) o comprovante de uma parcela paga. */
    async setInstallmentReceipt(reservationId: string, installmentId: string, path: string | null): Promise<void> {
      const found = await db
        .from("commission_installments")
        .select("receipt_path, paid_on")
        .eq("id", installmentId)
        .eq("reservation_id", reservationId)
        .maybeSingle();
      if (found.error || !found.data) throw new MutationError("Parcela não encontrada.");
      if (!found.data.paid_on) throw new MutationError("Marque a parcela como paga antes.");
      assertMutation(
        await db.from("commission_installments").update({ receipt_path: path }).eq("id", installmentId),
        "Não foi possível salvar o comprovante.",
      );
      if (found.data.receipt_path && found.data.receipt_path !== path) {
        await db.storage.from(RECEIPTS_BUCKET).remove([found.data.receipt_path]);
      }
    },

    /** Comissões ainda a pagar, de qualquer mês; `commission_amount` = o que falta pagar. */
    async listPending(): Promise<CommissionRow[]> {
      const result = await db
        .from("reservations")
        .select(ROW_COLUMNS)
        .not("commission_amount", "is", null)
        .is("commission_paid_on", null)
        .order("check_in", { ascending: true });
      const rows = await withGuestNames(unwrapList(result, "Listar comissões a pagar"));
      if (rows.length === 0) return rows;
      const open = unwrapList(
        await db
          .from("commission_installments")
          .select("reservation_id, amount")
          .is("paid_on", null)
          .in("reservation_id", rows.map((row) => row.id)),
        "Listar parcelas a pagar",
      );
      const openByReservation = new Map<string, number>();
      for (const item of open) {
        openByReservation.set(item.reservation_id, (openByReservation.get(item.reservation_id) ?? 0) + cents(item.amount));
      }
      return rows.map((row) =>
        openByReservation.has(row.id) ? { ...row, commission_amount: openByReservation.get(row.id)! / 100 } : row,
      );
    },
  };
}
