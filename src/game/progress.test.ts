import { describe, expect, it } from "vitest";
import { basicStrategy, dealerColumns, getChartCell } from "../data/basicStrategy";
import { dealItem, drillItems, itemsById } from "./items";
import { emptyProgress, grade, parseProgress, pickNext, type Progress } from "./progress";
import { getDecision } from "./strategy";

const DAY = 24 * 60 * 60 * 1000;
const moves = { H: "hit", S: "stand", D: "double", Ds: "double", Y: "split", "Y/N": "split", SUR: "surrender" } as const;

describe("drill items", () => {
  it("covers every square of the chart", () => {
    for (const section of ["hard", "soft", "pairs"] as const) {
      for (const row of Object.keys(basicStrategy[section])) {
        for (const dealer of dealerColumns) {
          const sameHandAsSurrender = section === "pairs" && row === "8,8" && dealer === "A";
          expect(itemsById.has(`${section}:${row}:${dealer}`)).toBe(!sameHandAsSurrender);
        }
      }
    }
    expect(drillItems.filter((item) => item.section === "surrender")).toHaveLength(7);
    expect(drillItems).toHaveLength(286);
  });

  it("deals a hand whose right answer is what that square says", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let round = 0; round < 40; round += 1) {
      for (const item of drillItems) {
        const { player, dealer } = dealItem(item, random);
        const decision = getDecision(player, dealer);
        const action = getChartCell(item.section, item.row, item.dealer)!;
        if (action === "N") {
          // "Don't split" squares are answered from the total.
          expect(decision.move, item.id).not.toBe("split");
          expect(player[0].rank === player[1].rank || item.row === "T,T").toBe(true);
        } else {
          expect(decision.move, item.id).toBe(moves[action as keyof typeof moves]);
          expect(decision.cell, item.id).toEqual({ section: item.section, row: item.row, dealer: item.dealer });
        }
      }
    }
  });
});

describe("spaced repetition", () => {
  const first = drillItems[0].id;
  const answerOthers = (progress: Progress, count: number) => {
    for (let index = 0; index < count; index += 1) progress = grade(progress, pickNext(progress, 0, () => 0.5), true, 0);
    return progress;
  };

  it("brings a miss back after 3 other hands, then 10, then 30", () => {
    let progress = grade(emptyProgress(), first, false, 0);
    for (const gap of [3, 10, 30]) {
      for (let index = 0; index < gap; index += 1) {
        const next = pickNext(progress, 0, () => 0.5);
        expect(next).not.toBe(first);
        progress = grade(progress, next, true, 0);
      }
      expect(pickNext(progress, 0, () => 0.5)).toBe(first);
      progress = grade(progress, first, true, 0);
    }
    expect(progress.items[first].dueAt).toBe(DAY);
  });

  it("starts over when a square is missed again", () => {
    let progress = grade(emptyProgress(), first, false, 0);
    progress = grade(answerOthers(progress, 3), first, true, 0);
    progress = grade(progress, first, false, 0);
    expect(progress.items[first]).toMatchObject({ step: 0, misses: 2 });
  });

  it("reviews a first-try correct square after 3 days, and early practice does not push it out", () => {
    let progress = grade(emptyProgress(), first, true, 0);
    expect(progress.items[first].dueAt).toBe(3 * DAY);
    progress = grade(progress, first, true, DAY);
    expect(progress.items[first].dueAt).toBe(3 * DAY);
  });

  it("shows all squares before repeating any that were answered correctly", () => {
    let progress = emptyProgress();
    const seen = new Set<string>();
    for (let index = 0; index < drillItems.length; index += 1) {
      const id = pickNext(progress, 0);
      seen.add(id);
      progress = grade(progress, id, true, 0);
    }
    expect(seen.size).toBe(drillItems.length);
  });

  it("keeps introducing new squares even when every answer is wrong", () => {
    let progress = emptyProgress();
    for (let index = 0; index < 90; index += 1) progress = grade(progress, pickNext(progress, 0), false, 0);
    expect(Object.keys(progress.items).length).toBeGreaterThanOrEqual(25);
  });

  it("survives damaged saved data", () => {
    expect(parseProgress("nonsense")).toEqual(emptyProgress());
    expect(parseProgress(null)).toEqual(emptyProgress());
    const saved = grade(emptyProgress(), first, false, 0);
    expect(parseProgress(JSON.stringify(saved))).toEqual(saved);
  });
});
