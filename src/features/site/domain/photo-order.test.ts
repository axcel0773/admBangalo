import { describe, expect, it } from "vitest";

import { groupPhotos, movedOrder } from "./photo-order";

const photos = [
  { id: "a", group: null },
  { id: "s1", group: "sora" },
  { id: "b", group: null },
  { id: "s2", group: "sora" },
];

describe("ordem das fotos", () => {
  it("troca com a vizinha do mesmo grupo, pulando as de outro grupo", () => {
    expect(movedOrder(photos, "s2", "up")).toEqual(["a", "s2", "b", "s1"]);
    expect(movedOrder(photos, "a", "down")).toEqual(["b", "s1", "a", "s2"]);
  });

  it("sem vizinha no grupo, não muda nada", () => {
    expect(movedOrder(photos, "a", "up")).toBeNull();
    expect(movedOrder(photos, "s2", "down")).toBeNull();
    expect(movedOrder(photos, "x", "up")).toBeNull();
  });

  it("agrupa área comum primeiro e não perde foto de bangalô excluído", () => {
    const groups = groupPhotos(
      [
        { id: "1", chaletId: null },
        { id: "2", chaletId: "sora" },
        { id: "3", chaletId: "apagado" },
      ],
      [{ id: "sora", name: "Bangalô Sora" }],
    );
    expect(groups.map((group) => [group.title, group.photos.map((p) => p.id)])).toEqual([
      ["Área comum", ["1", "3"]],
      ["Bangalô Sora", ["2"]],
    ]);
  });
});
