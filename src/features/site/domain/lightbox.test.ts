import { describe, expect, it } from "vitest";

import { lightboxPhotos } from "./lightbox";
import type { SitePhoto } from "./types";

function photo(url: string, chaletId: string | null, isHero = false): SitePhoto {
  return { url, chaletId, caption: null, alt: url, isHero, inGallery: false, inInstagram: false };
}

const all = [
  photo("capa", null, true),
  photo("sora-1", "sora"),
  photo("piscina", null),
  photo("asahi-1", "asahi"),
  photo("sora-2", "sora"),
  photo("jardim", null),
];

describe("fotos da galeria em tela cheia", () => {
  it("as do bangalô na ordem, depois a área comum com a capa por último", () => {
    expect(lightboxPhotos({ id: "sora" }, all).map((item) => item.url)).toEqual([
      "sora-1",
      "sora-2",
      "piscina",
      "jardim",
      "capa",
    ]);
  });

  it("bangalô sem fotos próprias recebe só as de área comum", () => {
    expect(lightboxPhotos({ id: "novo" }, all).map((item) => item.url)).toEqual([
      "piscina",
      "jardim",
      "capa",
    ]);
  });

  it("não repete a mesma foto", () => {
    const repeated = [...all, photo("piscina", null)];
    const urls = lightboxPhotos({ id: "sora" }, repeated).map((item) => item.url);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("sem nenhuma foto, lista vazia", () => {
    expect(lightboxPhotos({ id: "sora" }, [])).toEqual([]);
  });
});
