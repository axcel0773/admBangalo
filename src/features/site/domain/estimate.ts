import {
  buildChargeLines,
  nightlyBreakdown,
  roundMoney,
  seasonFor,
  sumCharges,
  type ChargeLine,
  type NightlyBreakdown,
  type StayContext,
} from "@/features/reservations/domain";
import { addDays, daysBetween, type IsoDate } from "@/lib/dates";

import type { SiteChalet, SiteFee, SitePackage } from "./types";

/**
 * Estimativa mostrada na página pública. Usa as mesmas regras de preço da nova reserva
 * (temporadas e taxas automáticas); o preço final é sempre o do orçamento da dona.
 */

export interface StayEstimate {
  nights: number;
  breakdown: NightlyBreakdown;
  lodging: number;
  /** Taxas somadas na estimativa (do bangalô ou gerais). */
  charges: ChargeLine[];
  /** Taxas medidas (energia): "cobrada pelo consumo", fora do total. */
  pendingCharges: string[];
  total: number;
  /** Maior valor entre o mínimo geral da página e o das temporadas tocadas. */
  minNights: number;
  belowMinNights: boolean;
  /** Pacote com o mesmo número de noites (só informativo). */
  matchingPackage: { name: string; total: number } | null;
}

function feesForChalet(chaletId: string, fees: SiteFee[]): SiteFee[] {
  return fees.filter((fee) => fee.chaletId === null || fee.chaletId === chaletId);
}

export function estimateStay(input: {
  chalet: SiteChalet;
  checkIn: IsoDate;
  checkOut: IsoDate;
  guests: number;
  fees: SiteFee[];
  packages: SitePackage[];
  /** Estadia mínima geral da página (padrão 1). */
  minNights?: number;
}): StayEstimate | null {
  const { chalet, checkIn, checkOut } = input;
  const breakdown = nightlyBreakdown({
    checkIn,
    checkOut,
    baseRate: chalet.baseNightlyRate,
    seasons: chalet.seasons,
  });
  if (!breakdown) return null;

  const nights = daysBetween(checkIn, checkOut);
  const stay: StayContext = { nights, guests: input.guests, includedGuests: chalet.baseGuests };
  const fees = feesForChalet(chalet.id, input.fees);
  const metered = fees.filter((fee) => fee.mode === "metered");
  const charges = buildChargeLines(
    fees.filter((fee) => fee.mode !== "metered"),
    stay,
  );

  let minNights = Math.max(1, input.minNights ?? 1);
  for (let index = 0; index < nights; index++) {
    const season = seasonFor(addDays(checkIn, index), chalet.seasons);
    if (season) minNights = Math.max(minNights, season.min_nights);
  }

  const lodging = breakdown.total;
  const match = input.packages.find((item) => item.nights === nights);

  return {
    nights,
    breakdown,
    lodging,
    charges,
    pendingCharges: metered.map((fee) => fee.name),
    total: roundMoney(lodging + sumCharges(charges)),
    minNights,
    belowMinNights: nights < minNights,
    matchingPackage: match ? { name: match.name, total: match.total } : null,
  };
}

/** "a partir de R$ X / noite": a menor diária entre a base e as temporadas que ainda vão acontecer. */
export function fromPrice(chalet: SiteChalet, today: IsoDate): number {
  const upcoming = chalet.seasons
    .filter((season) => season.end > today)
    .map((season) => season.nightly_rate);
  return Math.min(chalet.baseNightlyRate, ...upcoming);
}
