import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3000);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

/**
 * Testes de ponta a ponta. Rode `npm run build` antes: o servidor de teste
 * é o de produção (`next start`), igual ao que vai para a Vercel.
 */
export default defineConfig({
  testDir: "./e2e",
  // Cookie do link de acesso (porta do app): o /login só abre com ele. Ver e2e/support/access.ts.
  globalSetup: "./e2e/support/access.ts",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    storageState: "e2e/.auth/acesso.json",
  },
  // Mobile first: o fluxo principal roda no celular; o desktop confere o layout largo.
  projects: [
    { name: "celular", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testMatch: /smoke\.spec\.ts/ },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npm run start -- --port ${PORT}`,
        // /login responde 404 sem o link de acesso; robots.txt sempre responde.
        url: `${baseURL}/robots.txt`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
