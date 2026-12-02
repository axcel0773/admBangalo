import "server-only";

import type { IsoDate } from "@/lib/dates";
import { unwrapList } from "@/lib/supabase/result";
import type { DbClient } from "@/lib/supabase/server";

import type { CashPayment, ChaletRef, FinanceStay, MonthSummaryRow } from "../domain";
import type { ReportStay } from "../reports";

const STAY_COLUMNS =
  "reservation_id, chalet_name, main_guest_name, check_in, check_out, nights, guests_count, status, lodging_total, charges_total, energy_total, cleaning_total, grand_total, paid_total, balance_due, payment_status";

/** Consultas do Financeiro. O RLS limita tudo ao proprietário logado. */
export function createFinanceRepository(db: DbClient) {
  return {
    /** Estadias (não canceladas) que tocam o período [from, to]. */
    async listStaysTouching(from: IsoDate, to: IsoDate): Promise<FinanceStay[]> {
      const result = await db
        .from("reservation_financials")
        .select(STAY_COLUMNS)
        .neq("status", "cancelled")
        .lte("check_in", to)
        .gt("check_out", from)
        .order("check_in");
      return unwrapList(result, "Listar estadias do mês");
    },

    async listPaymentsBetween(from: IsoDate, to: IsoDate): Promise<CashPayment[]> {
      const result = await db
        .from("payments")
        .select("amount, kind, method, paid_at")
        .gte("paid_at", from)
        .lte("paid_at", to);
      return unwrapList(result, "Listar pagamentos do mês");
    },

    /** Soma das despesas lançadas no período (só o valor, sem trazer descrições). */
    async listExpenseAmounts(from: IsoDate, to: IsoDate): Promise<{ amount: number }[]> {
      const result = await db.from("expenses").select("amount").gte("spent_on", from).lte("spent_on", to);
      return unwrapList(result, "Listar despesas do mês");
    },

    /** Comissões de corretor pagas no período (por data do pagamento). */
    /** Parcelas de comissão pagas no período (entram nas despesas do mês em que foram pagas). */
    async listCommissionAmounts(from: IsoDate, to: IsoDate): Promise<{ commission_amount: number | null }[]> {
      const result = await db
        .from("commission_installments")
        .select("amount")
        .gte("paid_on", from)
        .lte("paid_on", to);
      return unwrapList(result, "Listar comissões pagas").map((row) => ({ commission_amount: row.amount }));
    },

    /** Estadias do ano (sem canceladas) com a origem da reserva, para o relatório anual. */
    async listYearStays(from: IsoDate, to: IsoDate): Promise<ReportStay[]> {
      const result = await db
        .from("reservation_financials")
        .select("reservation_id, chalet_name, check_in, check_out, nights, lodging_total")
        .neq("status", "cancelled")
        .lte("check_in", to)
        .gt("check_out", from);
      const stays = unwrapList(result, "Listar estadias do ano");
      if (stays.length === 0) return [];
      // Mesma janela de datas da consulta acima (e não uma lista de IDs, que estouraria a URL num ano cheio).
      const sources = unwrapList(
        await db.from("reservations").select("id, source").neq("status", "cancelled").lte("check_in", to).gt("check_out", from),
        "Listar origem das reservas",
      );
      const sourceById = new Map(sources.map((row) => [row.id, row.source]));
      return stays.map((stay) => ({ ...stay, source: sourceById.get(stay.reservation_id) ?? "other" }));
    },

    async listMonthlySummary(from: IsoDate, to: IsoDate): Promise<MonthSummaryRow[]> {
      const result = await db
        .from("monthly_summary")
        .select("month, revenue_expected, revenue_received")
        .gte("month", from)
        .lte("month", to)
        .order("month");
      return unwrapList(result, "Resumo mensal");
    },

    async listActiveChalets(): Promise<ChaletRef[]> {
      const result = await db.from("chalets").select("name, color").eq("active", true).order("name");
      return unwrapList(result, "Listar bangalôs");
    },
  };
}
