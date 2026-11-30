import "server-only";

import { listBlocksBetween, syncStaleSources } from "@/features/availability/services";
import { listChalets } from "@/features/chalets/services";
import { reservationsRepository } from "@/features/reservations/services";
import { addDays, type IsoDate } from "@/lib/dates";

import { nightOccupancy, shiftCalendarMonth, type CalendarBlock, type CalendarChalet, type CalendarStay, type NightOccupancy } from "./domain";

/** Bangalôs ativos e estadias que cruzam o período [start, start + days). */
export async function getCalendarData(
  start: IsoDate,
  days: number,
): Promise<{ chalets: CalendarChalet[]; stays: CalendarStay[]; blocks: CalendarBlock[] }> {
  const lastDay = addDays(start, days - 1);

  // Traz as datas novas do Airbnb/Booking antes de montar a tela (com prazo curto).
  await syncStaleSources().catch(() => undefined);

  const [chalets, stays, blocks] = await Promise.all([
    listChalets({ onlyActive: true }),
    reservationsRepository().then((repo) =>
      repo.list({
        statuses: ["pending", "confirmed", "checked_in", "checked_out"],
        // inclui quem sai no primeiro dia (aparece como "saída" na agenda)
        endingFrom: start,
        startingUntil: lastDay,
        limit: 500,
      }),
    ),
    listBlocksBetween(start, addDays(start, days)),
  ]);

  return {
    chalets: chalets.map(({ id, name, color, max_guests }) => ({ id, name, color, max_guests })),
    stays,
    blocks,
  };
}

/**
 * Ocupação por noite para o seletor "Ir para data": de 2 meses antes a 12 meses depois
 * do mês escolhido (o seletor navega por esses meses com as marcações).
 */
export async function getPickerOccupancy(month: IsoDate): Promise<{ occupancy: NightOccupancy; chalets: number }> {
  const from = shiftCalendarMonth(month, -2);
  const to = shiftCalendarMonth(month, 13);
  const [chalets, stays, blocks] = await Promise.all([
    listChalets({ onlyActive: true }),
    reservationsRepository().then((repo) =>
      repo.list({
        statuses: ["pending", "confirmed", "checked_in", "checked_out"],
        endingFrom: from,
        startingUntil: to,
        limit: 1000,
      }),
    ),
    listBlocksBetween(from, to),
  ]);
  const active = new Set(chalets.map((chalet) => chalet.id));
  return {
    occupancy: nightOccupancy(
      stays.filter((stay) => active.has(stay.chalet_id)),
      blocks.filter((block) => active.has(block.chalet_id)),
      from,
      to,
    ),
    chalets: active.size,
  };
}
