import { describe, expect, it } from "vitest";

import {
  bookingMessage,
  generalMessage,
  mapsEmbedUrl,
  mapsLinkUrl,
  shortChaletName,
  whatsappUrl,
} from "./whatsapp";

describe("WhatsApp", () => {
  it("sem datas: pede orçamento do bangalô", () => {
    expect(bookingMessage({ chaletName: "Bangalô Sora" })).toBe(
      "Olá! Vi o site e gostaria de um orçamento para o Bangalô Sora.",
    );
  });

  it("com datas, no plural", () => {
    expect(
      bookingMessage({
        chaletName: "Bangalô Sora",
        checkIn: "2026-12-05",
        checkOut: "2026-12-08",
        nights: 3,
        guests: 2,
      }),
    ).toBe(
      "Olá! Vi o site e gostaria de um orçamento para o Bangalô Sora, de 05/12 a 08/12 (3 noites), para 2 pessoas.",
    );
  });

  it("com datas, no singular", () => {
    expect(
      bookingMessage({
        chaletName: "Bangalô Sora",
        checkIn: "2026-12-05",
        checkOut: "2026-12-06",
        nights: 1,
        guests: 1,
      }),
    ).toBe(
      "Olá! Vi o site e gostaria de um orçamento para o Bangalô Sora, de 05/12 a 06/12 (1 noite), para 1 pessoa.",
    );
  });

  it("mensagem geral com o nome do negócio", () => {
    expect(generalMessage("Bangalôs da Cleide")).toBe(
      "Olá! Vi o site dos Bangalôs da Cleide e gostaria de mais informações.",
    );
    expect(generalMessage("")).toBe("Olá! Vi o site e gostaria de mais informações.");
  });

  it("link wa.me com acentos e espaços codificados", () => {
    const url = whatsappUrl("5573999866477", "Olá! Bangalô Sora");
    expect(url).toBe("https://wa.me/5573999866477?text=Ol%C3%A1!%20Bangal%C3%B4%20Sora");
    expect(decodeURIComponent(new URL(url).searchParams.get("text") ?? "")).toBe(
      "Olá! Bangalô Sora",
    );
  });
});

describe("mapa e nomes", () => {
  it("links do Google Maps", () => {
    expect(mapsEmbedUrl("Bangalo Guaratiba da Cleide")).toBe(
      "https://www.google.com/maps?q=Bangalo%20Guaratiba%20da%20Cleide&output=embed",
    );
    expect(mapsLinkUrl("Bangalo Guaratiba")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Bangalo%20Guaratiba",
    );
  });

  it("nome curto tira 'Bangalô '", () => {
    expect(shortChaletName("Bangalô Sora")).toBe("Sora");
    expect(shortChaletName("Bangalô Asahi 03")).toBe("Asahi 03");
    expect(shortChaletName("Casa Azul")).toBe("Casa Azul");
  });
});
