import { expect, test, type Page } from "@playwright/test";

import { createTestOwner, hasLocalSupabase, type TestOwner } from "./support/owner";
import {
  addDays,
  E2E_ENERGY_NOTE,
  E2E_FAQS,
  E2E_INSTAGRAM,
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

    // Só âncoras da própria página, WhatsApp, Google Maps e o perfil do Instagram.
    const hrefs = await page
      .locator("a[href]")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(href, `link inesperado: ${href}`).toMatch(
        /^(#[\w-]+|https:\/\/wa\.me\/55\d+\?text=|https:\/\/www\.google\.com\/maps|https:\/\/www\.instagram\.com\/)/,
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

  test("mostra comodidades, regras, anfitriã, perguntas e Instagram com os textos do banco", async ({
    page,
  }) => {
    await page.goto("/reservar");

    await expect(page.getByRole("heading", { name: "Tudo pronto para você chegar" })).toBeVisible();
    const amenities = page.locator("#comodidades");
    await expect(amenities).toContainText("Wi-Fi E2E");
    await expect(amenities).toContainText("Churrasqueira E2E");
    // Ícone que não existe cai em "outro", sem derrubar o item.
    await expect(amenities).toContainText("Item sem ícone E2E");
    await expect(amenities.getByRole("heading", { name: "Regras da casa" })).toBeVisible();
    await expect(amenities.getByText("Pets E2E")).toBeVisible();
    await expect(amenities).toContainText("Os detalhes vão no contrato da reserva.");

    const host = page.locator("#anfitria");
    await expect(host.getByRole("heading", { name: "Um sonho antigo em Guaratiba" })).toBeVisible();
    await expect(host).toContainText("Primeiro parágrafo da história E2E.");
    await expect(host).toContainText("Segundo parágrafo da história E2E.");
    await expect(host.locator("blockquote")).toContainText("Frase de destaque E2E.");
    await expect(host.locator("blockquote cite")).toContainText("Helena");
    await expect(host.getByRole("link", { name: "Falar com a Helena" })).toBeVisible();

    await expect(page.getByRole("heading", { name: "Perguntas frequentes" })).toBeVisible();

    const instagram = page.locator("#instagram");
    await expect(instagram.getByRole("heading", { name: "Viva antes de chegar" })).toBeVisible();
    const profile = instagram.getByRole("link", { name: "@bangalo.e2e" });
    await expect(profile).toHaveAttribute("href", E2E_INSTAGRAM);
    await expect(instagram.getByRole("link", { name: /^Ver no Instagram:/ })).toHaveCount(1);

    // O menu leva às seções novas.
    await page.getByRole("button", { name: "Abrir menu" }).click();
    await expect(page.getByRole("link", { name: "Comodidades" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Perguntas" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Como reservar" })).toHaveCount(0);
  });

  test("a primeira pergunta abre por padrão e clicar em outra abre a resposta", async ({
    page,
  }) => {
    await page.goto("/reservar");
    const [first, second] = E2E_FAQS;
    const faqs = page.locator("#perguntas details");
    await expect(faqs).toHaveCount(E2E_FAQS.length);

    await expect(faqs.nth(0)).toHaveJSProperty("open", true);
    await expect(page.getByText(first.answer)).toBeVisible();
    await expect(faqs.nth(1)).toHaveJSProperty("open", false);
    await expect(page.getByText(second.answer)).toBeHidden();

    await page.getByText(second.question).click();
    await expect(faqs.nth(1)).toHaveJSProperty("open", true);
    await expect(page.getByText(second.answer)).toBeVisible();
  });

  test("os dados estruturados incluem o FAQPage e o Instagram", async ({ page }) => {
    await page.goto("/reservar");
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((scripts) => scripts.map((script) => JSON.parse(script.textContent ?? "{}")));

    const faq = blocks.find((block) => block["@type"] === "FAQPage");
    expect(faq.mainEntity.map((item: { name: string }) => item.name)).toEqual(
      E2E_FAQS.map((item) => item.question),
    );
    const lodging = blocks.find((block) => block["@type"] === "LodgingBusiness");
    expect(lodging.sameAs).toEqual([E2E_INSTAGRAM]);
    expect(JSON.stringify(blocks)).not.toMatch(/99986|5573999/);
  });

  test("a galeria em tela cheia abre, avança com a seta e o Esc devolve o foco ao botão", async ({
    page,
  }) => {
    await page.goto(`/reservar?bangalo=${site.soraId}`);
    const open = page.getByRole("button", { name: `Ver as ${site.soraGalleryPhotos} fotos` });
    await expect(open).toBeVisible();
    // Só o bangalô com mais de uma foto ganha o botão.
    await expect(page.getByRole("button", { name: /^Ver as \d+ fotos$/ })).toHaveCount(1);

    await open.click();
    const dialog = page.getByRole("dialog", { name: /Fotos: Bangalô Sora/ });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(`1 / ${site.soraGalleryPhotos}`);

    await page.keyboard.press("ArrowRight");
    await expect(dialog).toContainText(`2 / ${site.soraGalleryPhotos}`);
    await page.keyboard.press("ArrowLeft");
    await expect(dialog).toContainText(`1 / ${site.soraGalleryPhotos}`);

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
  });

  test("as setas só trocam de foto com a galeria aberta", async ({ page }) => {
    await page.goto(`/reservar?bangalo=${site.soraId}`);
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("estadia mínima: uma noite não é aceita, duas mostram a estimativa e a energia", async ({
    page,
  }) => {
    const checkIn = addDays(site.busy.checkOut, 2);
    await page.goto(`/reservar?bangalo=${site.soraId}&entrada=${checkIn}`);
    const summary = page.getByLabel("Resumo da estadia");

    await clickDay(page, addDays(checkIn, 1));
    await expect(summary).toContainText("A estadia mínima é de 2 noites");
    await expect(page).not.toHaveURL(/saida=/);
    await expect(page).toHaveURL(new RegExp(`entrada=${checkIn}`));

    await clickDay(page, addDays(checkIn, 2));
    await expect(page).toHaveURL(new RegExp(`saida=${addDays(checkIn, 2)}`));
    await expect(summary).not.toContainText("A estadia mínima");
    // 2 noites × R$ 550 + Taxa de limpeza R$ 250; a energia fica fora do total.
    await expect(summary).toContainText("Taxa de limpeza");
    await expect(summary).toContainText("R$ 1.350");
    await expect(summary).toContainText("Energia");
    await expect(summary).toContainText(E2E_ENERGY_NOTE);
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
