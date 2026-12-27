import { describe, expect, it } from "vitest";
import { createShoe } from "./shoe";

describe("one-deck shoe", () => {
  it("starts with 52 unique cards", () => {
    const shoe = createShoe();
    expect(shoe.cards).toHaveLength(52);
    expect(new Set(shoe.cards.map((card) => `${card.rank}${card.suit}`)).size).toBe(52);
  });
});
