import { expect, test } from "@playwright/test";

import { accessKey } from "./support/access";

/**
 * Porta do app: um estranho (navegador sem o cookie do link de acesso) não acha nem a tela
 * de login. Só roda com LOGIN_ACCESS_KEY definida (CI e .env.test.local).
 */
test.describe("porta do app", () => {
  test.skip(!accessKey(), "LOGIN_ACCESS_KEY não definida (veja docs/deploy.md → Testes E2E).");
  // Navegador "limpo": sem o cookie que os outros testes recebem.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("sem o link, o app não existe: login e telas respondem 404 neutro", async ({ page }) => {
    for (const path of [
      "/",
      "/login",
      "/reservas",
      "/configuracoes",
      "/offline",
      "/login?next=/",
    ]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
      await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
      const text = await page.locator("body").innerText();
      expect(text, path).not.toMatch(/Bangal|Entrar|Senha|painel/i);
      expect(response?.headers()["x-robots-tag"]).toContain("noindex");
    }
  });

  test("link com a chave errada também é 404", async ({ page }) => {
    const response = await page.goto("/acesso/chave-errada-mas-bem-comprida-000");
    expect(response?.status()).toBe(404);
    await expect(page).not.toHaveURL(/\/login/);
  });

  test("a página pública e os links de e-mail continuam abertos", async ({ request }) => {
    const site = await request.get("/reservar");
    expect(await site.text()).not.toContain("Confira o endereço.");

    // Sem token válido, o callback manda para o login (não é barrado na porta).
    const callback = await request.get("/auth/callback", { maxRedirects: 0 });
    expect(callback.status()).toBe(307);
  });

  test("com o link certo, a tela de login abre e fica liberada neste aparelho", async ({
    page,
  }) => {
    await page.goto(`/acesso/${accessKey()}`);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByLabel("E-mail")).toBeVisible();

    // Depois do link, o app volta a se comportar como antes: tela protegida → login.
    await page.goto("/reservas");
    await expect(page).toHaveURL(/\/login\?next=%2Freservas/);

    const cookies = await page.context().cookies();
    const access = cookies.find((cookie) => cookie.name === "adm_acesso");
    expect(access?.httpOnly).toBe(true);
    expect(access?.value).not.toContain(accessKey() ?? "-");
  });
});
