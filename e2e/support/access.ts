import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { ACCESS_COOKIE, accessGate, accessToken } from "../../src/lib/access-gate";

/** Estado do navegador dos testes: já com o cookie do link de acesso (quando a porta está ligada). */
export const ACCESS_STATE_PATH = "e2e/.auth/acesso.json";

export function accessKey(): string | null {
  return accessGate().key;
}

/**
 * Roda antes dos testes: grava o cookie de acesso, para os testes do app abrirem o /login
 * como a dona faria depois de usar o link. Os testes da porta usam um navegador sem ele.
 */
export default async function globalSetup(): Promise<void> {
  const key = accessKey();
  const port = Number(process.env.PORT ?? 3000);
  const host = new URL(process.env.E2E_BASE_URL ?? `http://localhost:${port}`).hostname;
  const cookies = key
    ? [
        {
          name: ACCESS_COOKIE,
          value: await accessToken(key),
          domain: host,
          path: "/",
          expires: Math.floor(Date.now() / 1000) + 3600,
          httpOnly: true,
          secure: false,
          sameSite: "Lax" as const,
        },
      ]
    : [];
  await mkdir(dirname(ACCESS_STATE_PATH), { recursive: true });
  await writeFile(ACCESS_STATE_PATH, JSON.stringify({ cookies, origins: [] }));
}
