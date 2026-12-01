import { describe, expect, it } from "vitest";

import { isPublicPath, isPublicSitePath } from "./public-paths";

describe("rotas públicas", () => {
  it("página pública, login e iCal abrem sem login", () => {
    expect(isPublicPath("/reservar")).toBe(true);
    expect(isPublicPath("/reservar/previa")).toBe(true);
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/ical/abc")).toBe(true);
  });

  it("o resto do app exige login", () => {
    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/reservas")).toBe(false);
    expect(isPublicPath("/reservar-tudo")).toBe(false);
    expect(isPublicPath("/configuracoes/site")).toBe(false);
  });

  it("separa a página pública do resto (sem PWA nem indexação do app)", () => {
    expect(isPublicSitePath("/reservar")).toBe(true);
    expect(isPublicSitePath("/reservar/previa")).toBe(true);
    expect(isPublicSitePath("/reservar-tudo")).toBe(false);
    expect(isPublicSitePath("/login")).toBe(false);
    expect(isPublicSitePath("/")).toBe(false);
  });
});
