import { describe, expect, it } from "vitest";

import { accessGate, accessToken, hasAccess, safeEqual } from "./access-gate";

const KEY = "chave-de-teste-bem-comprida-123";

describe("porta do app (link secreto de acesso)", () => {
  it("sem a variável a porta fica desligada; chave curta liga a porta mas não abre", () => {
    expect(accessGate({})).toEqual({ enabled: false, key: null });
    expect(accessGate({ LOGIN_ACCESS_KEY: "  " })).toEqual({ enabled: false, key: null });
    expect(accessGate({ LOGIN_ACCESS_KEY: "curta" })).toEqual({ enabled: true, key: null });
    expect(accessGate({ LOGIN_ACCESS_KEY: ` ${KEY} ` })).toEqual({ enabled: true, key: KEY });
  });

  it("o cookie guarda o hash, não a chave", async () => {
    const token = await accessToken(KEY);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(token).not.toContain(KEY);
    expect(await accessToken(KEY)).toBe(token);
  });

  it("só o cookie da chave certa dá acesso", async () => {
    const token = await accessToken(KEY);
    expect(await hasAccess(token, KEY)).toBe(true);
    expect(await hasAccess(undefined, KEY)).toBe(false);
    expect(await hasAccess(token, `${KEY}x`)).toBe(false);
    expect(await hasAccess(KEY, KEY)).toBe(false);
  });

  it("comparação exata", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
