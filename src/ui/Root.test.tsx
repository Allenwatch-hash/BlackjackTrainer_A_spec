import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Root from "./Root";
import { SPLASH_MS } from "./Splash";

describe("intro screen", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("leaves on its own", () => {
    render(<Root />);
    expect(screen.getByRole("button", { name: "Skip intro" })).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(SPLASH_MS));
    expect(screen.getByLabelText("Current hand")).toBeInTheDocument();
  });

  it("can be skipped with a key without answering the first hand", () => {
    render(<Root />);
    fireEvent.keyDown(window, { key: "h" });
    expect(screen.getByLabelText("Current hand")).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });
});
