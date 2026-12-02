import { describe, expect, it } from "vitest";

import { instagramHandle, normalizeInstagram } from "./instagram";

const PROFILE = "https://www.instagram.com/bangaloguaratibadacleide/";

describe("perfil do Instagram", () => {
  it("aceita @usuario, link sem https e link completo", () => {
    expect(normalizeInstagram("@bangaloguaratibadacleide")).toBe(PROFILE);
    expect(normalizeInstagram("instagram.com/bangaloguaratibadacleide")).toBe(PROFILE);
    expect(normalizeInstagram("https://instagram.com/bangaloguaratibadacleide/?hl=pt")).toBe(
      PROFILE,
    );
    expect(normalizeInstagram(`  ${PROFILE}  `)).toBe(PROFILE);
  });

  it("vazio vira null e outro site ou usuário inválido vira undefined", () => {
    expect(normalizeInstagram("  ")).toBeNull();
    expect(normalizeInstagram("https://evil.com/x")).toBeUndefined();
    expect(normalizeInstagram("@com espaço")).toBeUndefined();
    expect(normalizeInstagram("https://instagram.com/")).toBeUndefined();
  });

  it("extrai o usuário da URL", () => {
    expect(instagramHandle(PROFILE)).toBe("bangaloguaratibadacleide");
    expect(instagramHandle("https://evil.com/x")).toBeNull();
    expect(instagramHandle(null)).toBeNull();
  });
});
