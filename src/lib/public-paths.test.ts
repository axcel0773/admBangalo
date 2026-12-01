import { describe, expect, it } from "vitest";

import { isPublicPath } from "./public-paths";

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
});
