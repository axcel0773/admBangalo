import { describe, expect, it } from "vitest";

import {
  checkInLabel,
  checkOutLabel,
  hourLabel,
  maxGuestsOf,
  priceRange,
  seafrontChalet,
} from "./labels";
import type { SiteChalet } from "./types";

const base: SiteChalet = {
  id: "sora",
  name: "Bangalô Sora",
  description: null,
  subtitle: "Frente para o mar · Condomínio Residencial Aurora",
  highlights: [],
  maxGuests: 6,
  baseGuests: 6,
  baseNightlyRate: 550,
  checkInTime: "12:00",
  checkOutTime: "10:00",
  seasons: [],
  photos: [],
};
const asahi: SiteChalet = { ...base, id: "asahi", subtitle: "Quarto com banheiro", maxGuests: 4 };

describe("textos da página", () => {
  it("horários", () => {
    expect(hourLabel("12:00")).toBe("12h");
    expect(hourLabel("09:30")).toBe("9h30");
    expect(checkInLabel([base, asahi])).toBe("a partir das 12h");
    expect(checkOutLabel([base, { ...asahi, checkOutTime: "11:00" }])).toBe("varia por bangalô");
  });

  it("capacidade e preço", () => {
    expect(maxGuestsOf([base, asahi])).toBe(6);
    expect(priceRange([550, 600])).toBe("R$ 550–600");
    expect(priceRange([550])).toBe("R$ 550");
    expect(priceRange([])).toBeNull();
  });

  it("só promete 'de frente para o mar' quando algum bangalô diz isso", () => {
    expect(seafrontChalet([asahi, base])?.id).toBe("sora");
    expect(seafrontChalet([asahi, { ...base, subtitle: "Bancada de mármore" }])).toBeNull();
  });
});
