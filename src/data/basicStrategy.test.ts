import { describe, expect, it } from "vitest";
import { basicStrategy, chartRows, type ChartSection } from "./basicStrategy";

// Blackjack Apprenticeship H17, typed out in the printed order. Columns: 2 3 4 5 6 7 8 9 10 A
const printed: Record<ChartSection, string> = {
  hard: `17 S S S S S S S S S S
16 S S S S S H H H H H
15 S S S S S H H H H H
14 S S S S S H H H H H
13 S S S S S H H H H H
12 H H S S S H H H H H
11 D D D D D D D D D D
10 D D D D D D D D H H
9 H D D D D H H H H H
8 H H H H H H H H H H`,
  soft: `A,9 S S S S S S S S S S
A,8 S S S S Ds S S S S S
A,7 Ds Ds Ds Ds Ds S S H H H
A,6 H D D D D H H H H H
A,5 H H D D D H H H H H
A,4 H H D D D H H H H H
A,3 H H H D D H H H H H
A,2 H H H D D H H H H H`,
  pairs: `A,A Y Y Y Y Y Y Y Y Y Y
T,T N N N N N N N N N N
9,9 Y Y Y Y Y N Y Y N N
8,8 Y Y Y Y Y Y Y Y Y Y
7,7 Y Y Y Y Y Y N N N N
6,6 Y/N Y Y Y Y N N N N N
5,5 N N N N N N N N N N
4,4 N N N Y/N Y/N N N N N N
3,3 Y/N Y/N Y Y Y Y N N N N
2,2 Y/N Y/N Y Y Y Y N N N N`,
  surrender: `17 - - - - - - - - - SUR
16 - - - - - - - SUR SUR SUR
15 - - - - - - - - SUR SUR
8,8 - - - - - - - - - SUR`,
};

describe("Blackjack Apprenticeship H17 chart", () => {
  it.each(["hard", "soft", "pairs", "surrender"] as const)("%s matches the printed chart, in printed order", (section) => {
    const actual = chartRows[section].map((row) => `${row} ${basicStrategy[section][row].join(" ")}`).join("\n");
    expect(actual).toBe(printed[section]);
    expect(Object.keys(basicStrategy[section])).toHaveLength(chartRows[section].length);
  });
});
