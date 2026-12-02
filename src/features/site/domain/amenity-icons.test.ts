import { describe, expect, it } from "vitest";

import { AMENITY_ICON_KEYS, amenityIcon, isAmenityIconKey } from "./amenity-icons";

describe("ícones das comodidades", () => {
  it("cada chave tem um ícone", () => {
    for (const key of AMENITY_ICON_KEYS) {
      expect(amenityIcon(key)).toBeTruthy();
    }
  });

  it("chave desconhecida cai em 'outro'", () => {
    expect(amenityIcon("futuro")).toBe(amenityIcon("outro"));
    expect(isAmenityIconKey("futuro")).toBe(false);
    expect(isAmenityIconKey("wifi")).toBe(true);
    expect(isAmenityIconKey("toString")).toBe(false);
  });
});
