import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY } from "../game/progress";
import { getDecision, answerLabel } from "../game/strategy";
import type { Card, Rank, Suit } from "../game/shoe";
import App, { AUTO_ADVANCE_MS, MISS_FLASH_MS, MISS_GUARD_MS } from "./App";
import "./strategy-chart.css";

describe("drill interface", () => {
  beforeEach(() => localStorage.clear());

  it("keeps the home link within the hosted app path", () => {
    render(<App />);
    expect(screen.getByRole("link", { name: "Blackjack Trainer home" })).toHaveAttribute("href", "./");
  });

  it("opens and closes the cheat sheet without replacing the current hand", () => {
    render(<App />);
    const hand = screen.getByLabelText("Current hand");
    const initialCards = hand.textContent;
    fireEvent.click(screen.getByRole("button", { name: "Open cheat sheet" }));
    expect(screen.getByRole("dialog", { name: "Basic strategy cheat sheet" })).toBeInTheDocument();
    const dialog = screen.getByRole("dialog", { name: "Basic strategy cheat sheet" });
    expect(within(dialog).getAllByRole("table")).toHaveLength(4);
    expect(within(dialog).getAllByRole("row")).toHaveLength(32 + 4);
    expect([...dialog.querySelectorAll(".strategy-block h3")].map((heading) => heading.textContent)).toEqual([
      "Hard totals",
      "Soft totals",
      "Pair splitting",
      "Surrender",
    ]);
    expect(dialog.querySelector(".table-scroll")).not.toBeInTheDocument();
    expect(getComputedStyle(dialog).overflowX).toBe("hidden");
    expect(getComputedStyle(dialog).overflowY).toBe("hidden");
    for (const table of within(dialog).getAllByRole("table")) {
      expect(getComputedStyle(table).width).toBe("100%");
      expect(getComputedStyle(table).minWidth).toBe("0");
      expect(getComputedStyle(table).tableLayout).toBe("fixed");
      expect(within(table).getAllByRole("columnheader")).toHaveLength(11);
    }
    expect(dialog.querySelector(".insurance-note")).toHaveTextContent("INSURANCE / EVEN MONEY DON'T TAKE");
    fireEvent.click(screen.getByRole("button", { name: "Close cheat sheet" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Current hand").textContent).toBe(initialCards);
  });

  it("uses dark grey headers and label cells on all four charts", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open cheat sheet" }));
    const dialog = screen.getByRole("dialog", { name: "Basic strategy cheat sheet" });
    const tables = within(dialog).getAllByRole("table");

    expect(tables).toHaveLength(4);
    for (const table of tables) {
      for (const header of within(table).getAllByRole("columnheader")) {
        expect(getComputedStyle(header).backgroundColor).toBe("rgb(51, 51, 51)");
        expect(getComputedStyle(header).color).toBe("rgb(255, 255, 255)");
      }
      for (const label of within(table).getAllByRole("rowheader")) {
        expect(getComputedStyle(label).backgroundColor).toBe("rgb(51, 51, 51)");
        expect(getComputedStyle(label).color).toBe("rgb(255, 255, 255)");
      }
    }
  });

  it("uses the approved v2 action colors", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open cheat sheet" }));
    const dialog = screen.getByRole("dialog", { name: "Basic strategy cheat sheet" });
    const approvedStyles = [
      ["action-h", "rgb(0, 0, 0)", "rgb(255, 255, 255)"],
      ["action-n", "rgb(0, 0, 0)", "rgb(255, 255, 255)"],
      ["action-s", "rgb(201, 184, 255)", "rgb(0, 0, 0)"],
      ["action-d", "rgb(255, 122, 0)", "rgb(0, 0, 0)"],
      ["action-y", "rgb(255, 122, 0)", "rgb(0, 0, 0)"],
      ["action-sur", "rgb(255, 122, 0)", "rgb(0, 0, 0)"],
      ["action-ds", "rgb(255, 255, 255)", "rgb(0, 0, 0)"],
      ["action-y-n", "rgb(255, 255, 255)", "rgb(0, 0, 0)"],
    ];

    for (const [className, background, color] of approvedStyles) {
      const cell = dialog.querySelector(`td.${className}`);
      expect(cell).not.toBeNull();
      expect(getComputedStyle(cell!).backgroundColor).toBe(background);
      expect(getComputedStyle(cell!).color).toBe(color);
    }
    for (const className of ["action-ds", "action-y-n"]) {
      expect(getComputedStyle(dialog.querySelector(`td.${className}`)!).borderColor).toBe("rgb(255, 122, 0)");
    }
  });

  it("uses the yellow highlight over every chart action color", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open cheat sheet" }));
    const dialog = screen.getByRole("dialog", { name: "Basic strategy cheat sheet" });
    const actionClasses = [
      "action-h",
      "action-s",
      "action-d",
      "action-ds",
      "action-y",
      "action-n",
      "action-y-n",
      "action-sur",
    ];

    for (const actionClass of actionClasses) {
      const cell = dialog.querySelector(`td.${actionClass}`);
      expect(cell).not.toBeNull();
      cell!.classList.add("highlight-cell");
      const styles = getComputedStyle(cell!);
      expect(styles.backgroundColor, actionClass).toBe("rgb(255, 235, 59)");
      expect(styles.color, actionClass).toBe("rgb(0, 0, 0)");
      expect(styles.borderTopWidth, actionClass).toBe("3px");
      expect(styles.borderTopColor, actionClass).toBe("rgb(0, 0, 0)");
    }
  });

  it("shows incorrect feedback and highlights the asked square", () => {
    vi.useFakeTimers();
    render(<App />);
    const id = screen.getByLabelText("Current hand").getAttribute("data-item")!;
    fireEvent.click(screen.getByRole("button", { name: wrongMove() }));
    expect(screen.getByRole("button", { name: correctMove() })).toHaveClass("is-answer");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(MISS_FLASH_MS));
    expect(screen.getByRole("heading", { name: "Incorrect" })).toBeInTheDocument();
    expect(screen.getByText(/Correct move:/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open cheat sheet" }));
    const dialog = screen.getByRole("dialog", { name: "Basic strategy cheat sheet" });
    const [section, row, upcard] = id.split(":");
    const title = { hard: "Hard totals", soft: "Soft totals", pairs: "Pair splitting", surrender: "Surrender" }[section as "hard"];
    const asked = within(dialog).getByRole("cell", { name: new RegExp(`^${title} ${row} against ${upcard}:`) });
    expect(asked).toHaveAttribute("data-highlighted", "true");
    expect(asked).toHaveClass("highlight-cell");
    vi.useRealTimers();
  });

  it("saves the miss and keeps it after a reload", () => {
    const first = render(<App />);
    const id = screen.getByLabelText("Current hand").getAttribute("data-item")!;
    fireEvent.click(screen.getByRole("button", { name: wrongMove() }));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).items[id].misses).toBe(1);
    first.unmount();

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Progress" }));
    const dialog = screen.getByRole("dialog", { name: "Your progress" });
    expect(within(dialog).getByText(/missed 1×/)).toBeInTheDocument();
  });

  it("needs a second tap to reset progress", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: wrongMove() }));
    fireEvent.click(screen.getByRole("button", { name: "Progress" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset progress" }));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).hands).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Tap again to erase everything" }));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).hands).toBe(0);
  });

  it("opens the chart on a miss, ignores mashing, and moves on with Space", () => {
    vi.useFakeTimers();
    render(<App />);
    const table = screen.getByLabelText("Current hand");
    const id = table.getAttribute("data-item");
    fireEvent.keyDown(window, { key: leftHand[wrongMove()] });
    fireEvent.keyDown(window, { key: " " });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(MISS_FLASH_MS));
    expect(screen.getByRole("dialog", { name: "Basic strategy cheat sheet" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: " " });
    fireEvent.keyDown(window, { key: "h" });
    expect(table.getAttribute("data-item")).toBe(id);
    act(() => void vi.advanceTimersByTime(MISS_GUARD_MS));
    fireEvent.keyDown(window, { key: " " });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(table.getAttribute("data-item")).not.toBe(id);
    vi.useRealTimers();
  });

  it.each([["left", "a s d z x"], ["right", "j k l m ,"]])("can be played with the %s hand", (_hand, keys) => {
    for (const [index, key] of keys.split(" ").entries()) {
      localStorage.clear();
      const view = render(<App />);
      const right = moves.indexOf(correctMove());
      fireEvent.keyDown(window, { key });
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).correct).toBe(Number(index === right));
      view.unmount();
    }
  });

  it("keeps sound off until asked, and remembers the choice", () => {
    const first = render(<App />);
    const button = screen.getByRole("button", { name: "Sound" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    first.unmount();
    render(<App />);
    expect(screen.getByRole("button", { name: "Sound" })).toHaveAttribute("aria-pressed", "true");
  });

  it("glows only for a right answer", () => {
    const right = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: correctMove() }));
    expect(right.container.querySelector(".right-glow")).not.toBeNull();
    right.unmount();
    const wrong = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: wrongMove() }));
    expect(wrong.container.querySelector(".right-glow")).toBeNull();
  });

  it("moves on by itself after a correct answer", () => {
    vi.useFakeTimers();
    render(<App />);
    const table = screen.getByLabelText("Current hand");
    const id = table.getAttribute("data-item");
    fireEvent.click(screen.getByRole("button", { name: correctMove() }));
    act(() => void vi.advanceTimersByTime(AUTO_ADVANCE_MS));
    expect(table.getAttribute("data-item")).not.toBe(id);
    vi.useRealTimers();
  });
});

const moves = ["Hit", "Stand", "Double", "Split", "Surrender"];
const leftHand: Record<string, string> = { Hit: "a", Stand: "s", Double: "d", Split: "z", Surrender: "x" };

function correctMove(): string {
  const cards = screen.getAllByRole("img", { name: /Player card/ }).map((element) => parseCard(element.getAttribute("aria-label")!));
  const upcard = parseCard(screen.getByRole("img", { name: /Dealer upcard/ }).getAttribute("aria-label")!);
  return answerLabel(getDecision(cards, upcard).move);
}

function wrongMove(): string {
  const right = correctMove();
  return moves.find((move) => move !== right)!;
}

function parseCard(label: string): Card {
  const encoded = label.slice(label.lastIndexOf(" ") + 1);
  return {
    rank: encoded.slice(0, -1) as Rank,
    suit: encoded.slice(-1) as Suit,
  };
}
