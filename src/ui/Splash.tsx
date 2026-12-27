import { useEffect, useRef } from "react";
import { basicStrategy, chartRows, type ChartAction } from "../data/basicStrategy";

export const SPLASH_MS = 3200;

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
    </button>
  );
}
