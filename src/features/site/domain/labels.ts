import type { SiteChalet } from "./types";

/** "12:00" → "12h"; "12:30" → "12h30". */
export function hourLabel(time: string): string {
  const [hours = "0", minutes = "00"] = time.split(":");
  return `${Number(hours)}h${minutes === "00" ? "" : minutes}`;
}

/** Horário comum a todos os bangalôs, ou null quando varia. */
function sharedTime(chalets: SiteChalet[], pick: (chalet: SiteChalet) => string): string | null {
  const times = new Set(chalets.map(pick));
  const [only] = [...times];
  return times.size === 1 && only ? only : null;
}

export function checkInLabel(chalets: SiteChalet[]): string {
  const time = sharedTime(chalets, (chalet) => chalet.checkInTime);
  return time ? `a partir das ${hourLabel(time)}` : "varia por bangalô";
}

export function checkOutLabel(chalets: SiteChalet[]): string {
  const time = sharedTime(chalets, (chalet) => chalet.checkOutTime);
  return time ? `até as ${hourLabel(time)}` : "varia por bangalô";
}

export function maxGuestsOf(chalets: SiteChalet[]): number {
  return Math.max(0, ...chalets.map((chalet) => chalet.maxGuests));
}

/** Bangalô que fica de frente para o mar (pela frase curta ou pelos destaques), se houver. */
export function seafrontChalet(chalets: SiteChalet[]): SiteChalet | null {
  const SEA = /\bmar\b/i;
  return (
    chalets.find(
      (chalet) =>
        SEA.test(chalet.subtitle ?? "") || chalet.highlights.some((item) => SEA.test(item)),
    ) ?? null
  );
}

/** Faixa de preço para o JSON-LD: "R$ 550–600". */
export function priceRange(prices: number[]): string | null {
  if (prices.length === 0) return null;
  const min = Math.round(Math.min(...prices));
  const max = Math.round(Math.max(...prices));
  return min === max ? `R$ ${min}` : `R$ ${min}–${max}`;
}
