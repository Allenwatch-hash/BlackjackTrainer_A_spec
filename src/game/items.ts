import { chartRows, dealerColumns, getChartCell, type ChartSection, type DealerColumn } from "../data/basicStrategy";
import { suits, type Card, type Rank } from "./shoe";

/** One chart square that can be put in front of the player as a hand. */
export interface DrillItem {
  id: string;
  section: ChartSection;
  row: string;
  dealer: DealerColumn;
}

const sections: ChartSection[] = ["hard", "soft", "pairs", "surrender"];

export const drillItems: readonly DrillItem[] = sections.flatMap((section) =>
  chartRows[section].flatMap((row) =>
    dealerColumns
      .filter((dealer) => {
        if (section === "surrender") return getChartCell("surrender", row, dealer) === "SUR";
        // 8,8 v A is the same hand as the 8,8 surrender square.
        if (section === "pairs" && row === "8,8") return getChartCell("surrender", row, dealer) !== "SUR";
        return true;
      })
      .map((dealer) => ({ id: `${section}:${row}:${dealer}`, section, row, dealer })),
  ),
);

export const itemsById = new Map(drillItems.map((item) => [item.id, item]));

const pick = <T,>(values: readonly T[], random: () => number): T => values[Math.floor(random() * values.length)];

function card(value: string, random: () => number): Card {
  const rank = value === "T" || value === "10" ? pick<Rank>(["10", "J", "Q", "K"], random) : (value as Rank);
  return { rank, suit: pick(suits, random) };
}

/** All ways to make a hard total from distinct non-Ace values. */
function hardCombos(total: number, size: number, floor = 2): number[][] {
  if (size === 1) return total >= floor && total <= 10 ? [[total]] : [];
  const combos: number[][] = [];
  for (let value = floor; value <= 10; value += 1) {
    // Two-card hands must not be pairs; three-card hands may repeat a value.
    for (const rest of hardCombos(total - value, size - 1, size === 2 ? value + 1 : value)) {
      combos.push([value, ...rest]);
    }
  }
  return combos;
}

export function dealItem(item: DrillItem, random: () => number = Math.random): { player: Card[]; dealer: Card } {
  let values: string[];
  if (item.section === "soft" || item.section === "pairs" || item.row === "8,8") {
    values = item.row.split(",");
  } else {
    // A hard square that two cards would surrender is drilled as a three-card hand.
    const shadowed = item.section === "hard" && getChartCell("surrender", item.row, item.dealer) === "SUR";
    values = pick(hardCombos(Number(item.row), shadowed ? 3 : 2), random).map(String);
  }
  const player = values.map((value) => card(value, random));
  if (random() < 0.5) player.reverse();
  return { player, dealer: card(item.dealer, random) };
}
