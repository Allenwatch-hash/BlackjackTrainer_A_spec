import { useEffect, useRef } from "react";
import { basicStrategy, chartRows, type ChartAction } from "../data/basicStrategy";

export const SPLASH_MS = 3200;

// A 5x7 pixel font, only the letters the splash needs. Drawn here so it works offline.
const glyphs: Record<string, string> = {
  A: "01110 10001 10001 11111 10001 10001 10001",
  B: "11110 10001 10001 11110 10001 10001 11110",
  C: "01111 10000 10000 10000 10000 10000 01111",
  D: "11110 10001 10001 10001 10001 10001 11110",
  E: "11111 10000 10000 11110 10000 10000 11111",
  G: "01111 10000 10000 10011 10001 10001 01110",
  H: "10001 10001 10001 11111 10001 10001 10001",
  I: "11111 00100 00100 00100 00100 00100 11111",
  J: "00111 00010 00010 00010 00010 10010 01100",
  K: "10001 10010 10100 11000 10100 10010 10001",
  L: "10000 10000 10000 10000 10000 10000 11111",
  M: "10001 11011 10101 10101 10001 10001 10001",
  N: "10001 11001 10101 10011 10001 10001 10001",
  O: "01110 10001 10001 10001 10001 10001 01110",
  P: "11110 10001 10001 11110 10000 10000 10000",
  R: "11110 10001 10001 11110 10100 10010 10001",
  S: "01111 10000 10000 01110 00001 00001 11110",
  T: "11111 00100 00100 00100 00100 00100 00100",
};

/** One square path per lit pixel. */
function pixels(rows: string[], lit: string, offsetX = 0): string {
  return rows.flatMap((row, y) => [...row].map((cell, x) => (cell === lit ? `M${x + offsetX} ${y}h1v1h-1z` : ""))).join("");
}

function PixelText({ text, size }: { text: string; size: "big" | "small" }) {
  const path = [...text].map((letter, index) => (glyphs[letter] ? pixels(glyphs[letter].split(" "), "1", index * 6) : "")).join("");
  const width = text.length * 6 - 1;
  return (
    <svg aria-label={text} className={`pixel-text pixel-${size}`} role="img" shapeRendering="crispEdges" style={{ aspectRatio: `${width} / 7` }} viewBox={`0 0 ${width} 7`}>
      <path d={path} fill="currentColor" />
    </svg>
  );
}

// The real chart, top to bottom: hard, soft, pairs. null is the gap between tables.
const codeRows: Array<readonly ChartAction[] | null> = (["hard", "soft", "pairs"] as const).flatMap((section, index) => [
  ...(index ? [null] : []),
  ...chartRows[section].map((row) => basicStrategy[section][row] as readonly ChartAction[]),
]);

// Brighter means "do more than the default", so the chart's shapes show up in one colour.
const shade: Record<ChartAction, string> = {
  H: "#17663a", N: "#17663a", S: "#2bd96b", D: "#d8ffe4", Ds: "#d8ffe4", Y: "#d8ffe4", "Y/N": "#8dffba", SUR: "#d8ffe4",
};

/** Letters rain down and lock into place, left to right, until the chart is standing there. */
function useCodeRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let context: CanvasRenderingContext2D | null = null;
    try {
      context = canvas.getContext("2d");
    } catch {
      return;
    }
    if (!context) return;
    const paint = context;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    paint.scale(ratio, ratio);
    paint.textAlign = "center";
    paint.textBaseline = "middle";

    const cellHeight = height / codeRows.length;
    const cellWidth = Math.min(width / 10, cellHeight * 2);
    const margin = (width - cellWidth * 10) / 2;
    const font = `700 ${Math.min(14, cellHeight * 0.85)}px ui-monospace, monospace`;
    const cells = codeRows.flatMap((actions, row) =>
      (actions ?? []).map((action, column) => ({
        action,
        x: margin + (column + 0.5) * cellWidth,
        y: (row + 0.5) * cellHeight,
        lands: 500 + column * 120 + row * 18 + Math.random() * 260,
      })),
    );
    const noise = ["H", "S", "D", "Y", "N"];
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;

    const draw = () => {
      const time = still ? SPLASH_MS : performance.now() - start;
      paint.clearRect(0, 0, width, height);
      paint.font = font;
      for (const cell of cells) {
        const wait = cell.lands - time;
        if (wait <= 0) {
          // A short white flash as each letter locks.
          paint.fillStyle = wait > -90 ? "#ffffff" : shade[cell.action];
          paint.fillText(cell.action, cell.x, cell.y);
          continue;
        }
        const head = cell.y - wait * 0.5;
        for (let trail = 0; trail < 4; trail += 1) {
          paint.fillStyle = `rgba(43, 217, 107, ${0.55 - trail * 0.15})`;
          paint.fillText(noise[Math.floor(Math.random() * noise.length)], cell.x, head - trail * cellHeight);
        }
      }
      if (!still) frame = window.requestAnimationFrame(draw);
    };
    draw();
    return () => window.cancelAnimationFrame(frame);
  }, []);
  return canvasRef;
}

export default function Splash({ onDone }: { onDone: () => void }) {
  const canvasRef = useCodeRain();
  useEffect(() => {
    const timer = window.setTimeout(onDone, SPLASH_MS);
    const skip = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      onDone();
    };
    window.addEventListener("keydown", skip);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", skip);
    };
  }, [onDone]);

  return (
    <button aria-label="Skip intro" className="splash" onClick={onDone} type="button">
      <canvas aria-hidden="true" ref={canvasRef} />
      <span className="splash-title">
        <PixelText size="big" text="BLACKJACK" />
        <PixelText size="small" text="SEE THE CODE" />
      </span>
    </button>
  );
}
