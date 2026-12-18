import type { Step } from "../core/index.ts";
import { barHeight, chartArea, slot } from "./geometry.ts";

export type PaintMode = "bar" | "point";

export type ChartState = {
  elements: readonly number[];
  maxValue: number;
  mode: PaintMode;
  lastStep: Step | undefined;
  finished: boolean;
  /** 0 = no indicator, 1 or 2 = the two colours of the blinking indicator */
  tickIndicator: 0 | 1 | 2;
};

const LIGHT = {
  background: "#e9e9e9",
  axis: "#222",
  bar: "#006400",
  barDone: "#2a6fb0",
  compare: "#e0a030",
  changed: "#c0392b",
  outline: "rgba(0,0,0,0.55)",
  indicator1: "#808080",
  indicator2: "#a9a9a9",
};

const DARK: typeof LIGHT = {
  background: "#171a21",
  axis: "#c9cdd6",
  bar: "#3a9d4a",
  barDone: "#4a90d9",
  compare: "#e0a030",
  changed: "#e0584a",
  outline: "rgba(255,255,255,0.35)",
  indicator1: "#8b909c",
  indicator2: "#c5c9d3",
};

/** True when the system asks for the dark appearance (the page follows it automatically). */
export function darkScheme(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** Makes the canvas sharp on high-density screens. Returns the size in CSS pixels. */
export function fitCanvas(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number): void {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const w = Math.round(cssWidth * dpr);
  const h = Math.round(cssHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
}

/** Draws the elements as bars or points, with the last step highlighted. */
export function drawChart(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number, state: ChartState): void {
  fitCanvas(canvas, cssWidth, cssHeight);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = canvas.width / cssWidth;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const COLORS = darkScheme() ? DARK : LIGHT;
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const area = chartArea(cssWidth, cssHeight);
  const count = state.elements.length;

  const marked = new Map<number, string>();
  const step = state.lastStep;
  if (step && !state.finished) {
    if (step.kind === "compare") {
      marked.set(step.i, COLORS.compare);
      if (step.j >= 0) marked.set(step.j, COLORS.compare);
    } else if (step.kind === "swap") {
      marked.set(step.i, COLORS.changed);
      marked.set(step.j, COLORS.changed);
    } else {
      marked.set(step.i, COLORS.changed);
    }
  }

  const base = state.finished ? COLORS.barDone : COLORS.bar;
  for (let i = 0; i < count; i++) {
    const s = slot(i, count, area);
    const h = barHeight(state.elements[i], state.maxValue, area);
    const top = area.y + area.h - h;
    ctx.fillStyle = marked.get(i) ?? base;
    if (state.mode === "bar") {
      ctx.fillRect(s.x, top, s.w, h);
    } else {
      const dot = Math.max(3, Math.min(s.w, 14));
      ctx.fillRect(s.x + (s.w - dot) / 2, top, dot, dot);
    }
    if (s.w >= 4) {
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 1;
      if (state.mode === "bar") ctx.strokeRect(s.x + 0.5, top + 0.5, s.w - 1, h - 1);
      else {
        const dot = Math.max(3, Math.min(s.w, 14));
        ctx.strokeRect(s.x + (s.w - dot) / 2 + 0.5, top + 0.5, dot - 1, dot - 1);
      }
    }
  }

  // axis
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(area.x - 2, area.y - 4);
  ctx.lineTo(area.x - 2, area.y + area.h + 1);
  ctx.lineTo(area.x + area.w + 2, area.y + area.h + 1);
  ctx.stroke();

  if (state.tickIndicator !== 0) {
    ctx.fillStyle = state.tickIndicator === 1 ? COLORS.indicator1 : COLORS.indicator2;
    ctx.beginPath();
    ctx.arc(cssWidth - 22, 13, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}
