import { useEffect, useRef } from "react";

export const SPLASH_MS = 2600;

// A 5x7 pixel font, only the letters the splash needs. Drawn here so it works offline.
const glyphs: Record<string, string> = {
  A: "01110 10001 10001 11111 10001 10001 10001",
  B: "11110 10001 10001 11110 10001 10001 11110",
  C: "01111 10000 10000 10000 10000 10000 01111",
  D: "11110 10001 10001 10001 10001 10001 11110",
  E: "11111 10000 10000 11110 10000 10000 11111",
  G: "01111 10000 10000 10011 10001 10001 01110",
  I: "11111 00100 00100 00100 00100 00100 11111",
  J: "00111 00010 00010 00010 00010 10010 01100",
  K: "10001 10010 10100 11000 10100 10010 10001",
  L: "10000 10000 10000 10000 10000 10000 11111",
  M: "10001 11011 10101 10101 10001 10001 10001",
  N: "10001 11001 10101 10011 10001 10001 10001",
  O: "01110 10001 10001 10001 10001 10001 01110",
  P: "11110 10001 10001 11110 10000 10000 10000",
  R: "11110 10001 10001 11110 10100 10010 10001",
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

// 3.5" disk: g = body, d = shutter and hole, w = label, l = label lines.
const floppy = [
  "gggggggggggggg..",
  "gggddddddddddgg.",
  "gggddddddggddggg",
  "gggddddddggddggg",
  "gggddddddggddggg",
  "gggddddddddddggg",
  "gggggggggggggggg",
  "gggggggggggggggg",
  "ggwwwwwwwwwwwwgg",
  "ggwllllllllllwgg",
  "ggwwwwwwwwwwwwgg",
  "ggwllllllllwwwgg",
  "ggwwwwwwwwwwwwgg",
  "ggwllllllwwwwwgg",
  "gdwwwwwwwwwwwwdg",
  "gggggggggggggggg",
];
const floppyColors = { g: "#1fbf5b", d: "#04210f", w: "#d8ffe4", l: "#2f8f5b" };

function useMatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let context: CanvasRenderingContext2D | null = null;
    try {
      context = canvas.getContext("2d");
    } catch {
      return;
    }
    if (!context) return;
    const paint = context;
    const cell = 14;
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    const drops = Array.from({ length: Math.ceil(canvas.width / cell) }, () => -Math.floor(Math.random() * 30));
    const symbols = "01A23456789JQK♠♥♦♣";
    const step = () => {
      paint.fillStyle = "rgba(0, 0, 0, 0.16)";
      paint.fillRect(0, 0, canvas.width, canvas.height);
      paint.font = `${cell}px ui-monospace, monospace`;
      paint.fillStyle = "#2bd96b";
      drops.forEach((drop, column) => {
        paint.fillText(symbols[Math.floor(Math.random() * symbols.length)], column * cell, drop * cell);
        drops[column] = drop * cell > canvas.height && Math.random() > 0.9 ? 0 : drop + 1;
      });
    };
    // Run some frames up front so the screen is already raining when it appears.
    for (let frame = 0; frame < 60; frame += 1) step();
    const timer = window.setInterval(step, 55);
    return () => window.clearInterval(timer);
  }, []);
  return canvasRef;
}

export default function Splash({ onDone }: { onDone: () => void }) {
  const canvasRef = useMatrixRain();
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
      <span className="splash-box">
        <svg aria-hidden="true" className="floppy" shapeRendering="crispEdges" viewBox="0 0 16 16">
          {Object.entries(floppyColors).map(([key, color]) => <path d={pixels(floppy, key)} fill={color} key={key} />)}
        </svg>
        <PixelText size="big" text="BLACKJACK" />
        <PixelText size="small" text="PROGRAM TRAINER" />
        <span aria-hidden="true" className="load-bar"><i /></span>
        <span className="splash-hint">TAP OR PRESS A KEY</span>
      </span>
    </button>
  );
}
