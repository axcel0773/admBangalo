import { describe, expect, it } from "vitest";

import { moveItem } from "./list-order";

describe("mover item da lista", () => {
  it("sobe e desce uma posição", () => {
    expect(moveItem(["a", "b", "c"], 1, "up")).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 1, "down")).toEqual(["a", "c", "b"]);
  });

  it("nos limites, não muda nada", () => {
    const list = ["a", "b"];
    expect(moveItem(list, 0, "up")).toBe(list);
    expect(moveItem(list, 1, "down")).toBe(list);
    expect(moveItem(list, 5, "up")).toBe(list);
  });
});
