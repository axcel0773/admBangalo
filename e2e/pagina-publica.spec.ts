import { expect, test, type Page } from "@playwright/test";

import { createTestOwner, hasLocalSupabase, type TestOwner } from "./support/owner";
import {
  addDays,
  E2E_SITE_SLUG,
  SECRET_GUEST,
  seedPublicSite,
  setSiteEnabled,
  type SeededSite,
} from "./support/site";

/**
 * Página pública /reservar, SEM login. O servidor precisa rodar com SITE_SLUG=pagina-e2e
 * (CI e .env.test.local) e o Supabase local com as migrações.
 */

/** "2026-12-05" → "05/12", como na mensagem do WhatsApp. */
function shortDate(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

/** Clica no dia do calendário, avançando de mês até ele aparecer. */
async function clickDay(page: Page, day: string) {
  const button = page.locator(`#reservar button[data-day="${day}"]:visible`).first();
  for (let attempt = 0; attempt < 3 && !(await button.isVisible()); attempt++) {
    await page.locator("#reservar").getByRole("button", { name: "Próximo mês" }).click();
  }
  await button.click();
}

test.describe("página pública de reservas", () => {
  test.skip(
    !hasLocalSupabase() || process.env.SITE_SLUG !== E2E_SITE_SLUG,
    `Precisa do Supabase local e de SITE_SLUG=${E2E_SITE_SLUG} (veja docs/deploy.md → Testes E2E).`,
  );

  let owner: TestOwner;
  let site: SeededSite;
  test.beforeEach(async () => {
    owner = await createTestOwner();
    site = await seedPublicSite(owner.id);
  });
  test.afterEach(async () => {
    await owner?.remove();
  });

  test("abre sem login e não mostra hóspede nem o número escrito", async ({ page }) => {
    const response = await page.goto("/reservar");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Bangalô Sora" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Bangalô Asahi 03" })).toBeVisible();

    const html = await page.content();
    expect(html).not.toContain(SECRET_GUEST);
    expect(html).not.toContain("Airbnb");
    // O número só existe dentro dos links wa.me, nunca como texto.
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(/99986|5573999/);
    await expect(page.locator('a[href^="https://wa.me/55"]').first()).toBeAttached();
  });

  test("nada na página leva ao app: links, instalação e service worker", async ({ page }) => {
    await page.goto("/reservar");

    // Só âncoras da própria página, WhatsApp e Google Maps.
    const hrefs = await page
      .locator("a[href]")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(href, `link inesperado: ${href}`).toMatch(
        /^(#[\w-]+|https:\/\/wa\.me\/55\d+\?text=|https:\/\/www\.google\.com\/maps)/,
      );
    }

    // Sem "Instalar app" (manifest) e sem o service worker do app.
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
    await page.waitForTimeout(1500);
    const workers = await page.evaluate(async () =>
      "serviceWorker" in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0,
    );
    expect(workers).toBe(0);
  });

  test("buscadores só veem a página pública", async ({ request }) => {
    const site = await request.get("/reservar");
    expect(site.headers()["x-robots-tag"]).toBeUndefined();

    const login = await request.get("/login");
    expect(login.headers()["x-robots-tag"]).toContain("noindex");

    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Allow: /reservar$");
    expect(robots).toMatch(/^Disallow: \/$/m);
    expect(robots).not.toContain("Allow: /login");
  });

  test.describe("no celular", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("escolhe as datas e o botão leva a mensagem pronta ao WhatsApp", async ({ page }) => {
      const checkIn = addDays(site.busy.checkOut, 2);
      const checkOut = addDays(checkIn, 2);
      await page.goto(`/reservar?bangalo=${site.soraId}&entrada=${checkIn}`);
      const bar = page.getByRole("complementary", { name: "Barra de reserva" });

      // Só com a entrada, ainda não há estadia montada: nada de barra fixa.
      await expect(bar).toHaveCount(0);

      await clickDay(page, checkOut);
      await expect(page).toHaveURL(new RegExp(`saida=${checkOut}`));
      // 2 noites × R$ 550 + taxa R$ 250
      await expect(page.getByLabel("Resumo da estadia")).toContainText("R$ 1.350");

      await expect(bar).toBeVisible();
      const link = bar.getByRole("link", { name: "Pedir orçamento" });
      const href = (await link.getAttribute("href")) ?? "";
      expect(href.startsWith("https://wa.me/55")).toBe(true);
      const message = decodeURIComponent(href.split("text=")[1] ?? "");
      expect(message).toContain(`de ${shortDate(checkIn)} a ${shortDate(checkOut)} (2 noites)`);
      expect(message).toContain("Bangalô Sora");

      // Trocar de bangalô limpa as datas e a barra sai da tela.
      await page.getByRole("radio", { name: "Asahi 03" }).click();
      await expect(bar).toHaveCount(0);
    });

    test("sem datas, o WhatsApp está no cartão do resumo e na faixa final", async ({ page }) => {
      await page.goto(`/reservar?bangalo=${site.soraId}`);
      await expect(page.getByRole("complementary", { name: "Barra de reserva" })).toHaveCount(0);

      const card = page
        .getByLabel("Resumo da estadia")
        .getByRole("link", { name: /^Pedir orçamento/ });
      await expect(card).toBeVisible();
      const cardMessage = decodeURIComponent(
        (await card.getAttribute("href"))?.split("text=")[1] ?? "",
      );
      // Sem datas: a mensagem leva só o bangalô escolhido.
      expect(cardMessage).toBe("Olá! Vi o site e gostaria de um orçamento para o Bangalô Sora.");

      const final = page
        .locator("section", { has: page.getByRole("heading", { name: "Tem uma data em mente?" }) })
        .getByRole("link", { name: "Falar no WhatsApp" });
      await expect(final).toBeVisible();
      expect(await final.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/55\d+\?text=/);
    });

    test("não deixa atravessar um dia ocupado: o clique vira nova entrada", async ({ page }) => {
      const checkIn = addDays(site.busy.checkIn, -2);
      const across = addDays(site.busy.checkOut, 2);
      await page.goto(`/reservar?bangalo=${site.soraId}&entrada=${checkIn}`);

      // O dia da entrada da reserva ainda serve de saída; o do meio da reserva, não.
      await expect(
        page.locator(`#reservar button[data-day="${addDays(site.busy.checkIn, 1)}"]`).first(),
      ).toHaveAttribute("aria-disabled", "true");

      await clickDay(page, across);
      await expect(page).toHaveURL(new RegExp(`entrada=${across}`));
      await expect(page).not.toHaveURL(/saida=/);
    });
  });

  test.describe("no computador", () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test("dois meses lado a lado e a barra da capa acompanha as datas", async ({ page }) => {
      const checkIn = addDays(site.today, 10);
      const checkOut = addDays(checkIn, 3);
      await page.goto(
        `/reservar?bangalo=${site.asahiId}&entrada=${checkIn}&saida=${checkOut}&pessoas=4`,
      );

      await expect(page.locator("#reservar [role=grid]:visible")).toHaveCount(2);
      const summary = page.getByLabel("Resumo da reserva");
      await expect(summary).toContainText(shortDate(checkIn));
      await expect(summary).toContainText(shortDate(checkOut));
      await expect(summary).toContainText("4 pessoas");
    });
  });

  test("com a página desligada, /reservar responde 404", async ({ page }) => {
    await setSiteEnabled(owner.id, false);
    const response = await page.goto("/reservar");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Página indisponível" })).toBeVisible();
  });

  test("só a página pública libera o iframe do mapa", async ({ request }) => {
    const site = await request.get("/reservar");
    const siteCsp = site.headers()["content-security-policy"] ?? "";
    expect(siteCsp).toContain("frame-src https://www.google.com");
    expect(siteCsp).toContain("frame-ancestors 'none'");

    const login = await request.get("/login");
    expect(login.headers()["content-security-policy"]).toContain("frame-src 'none'");
  });
});
