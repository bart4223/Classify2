import type { Session, SortItem } from "../core/index.ts";
import { SCENARIO_DESCRIPTIONS } from "../core/index.ts";
import { drawChart, darkScheme } from "./chart.ts";
import type { PaintMode } from "./chart.ts";
import { Panel } from "./panel.ts";

export const CANVAS_WIDTH = 400;
export const CANVAS_HEIGHT = 260;
export const PANEL_WIDTH = CANVAS_WIDTH + 22;

const pad2 = (n: number): string => String(n).padStart(2, "0");
const clock = (ms: number): string => {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
};

/** The window of one algorithm: bar/point switch, chart, counters and its own log. */
export class ItemPanel {
  readonly panel: Panel;
  readonly item: SortItem;
  private readonly canvas: HTMLCanvasElement;
  private readonly counts: HTMLDivElement;
  private readonly logArea: HTMLTextAreaElement;
  private readonly maxValue: number;
  private mode: PaintMode = "bar";
  private readonly radios: HTMLInputElement[] = [];
  private seen = { revision: -1, mode: "", running: false, logLength: -1, dpr: 0, dark: false };

  constructor(workspace: HTMLElement, item: SortItem, maxValue: number) {
    this.item = item;
    this.maxValue = maxValue;
    this.panel = new Panel(workspace, {
      width: PANEL_WIDTH,
      title: item.title,
      subtitle: `${item.scenario} - ${SCENARIO_DESCRIPTIONS[item.scenario]}`,
    });

    const tools = document.createElement("div");
    tools.className = "tools";
    for (const [value, label] of [["bar", "Bar"], ["point", "Point"]] as const) {
      const l = document.createElement("label");
      const r = document.createElement("input");
      r.type = "radio";
      r.name = `mode-${item.index}`;
      r.value = value;
      r.checked = value === this.mode;
      r.addEventListener("change", () => {
        this.mode = value;
      });
      this.radios.push(r);
      l.append(r, ` ${label}`);
      tools.append(l);
    }

    this.canvas = document.createElement("canvas");
    this.canvas.className = "chart";
    this.counts = document.createElement("div");
    this.counts.className = "counts";
    this.logArea = document.createElement("textarea");
    this.logArea.className = "plog";
    this.logArea.readOnly = true;
    this.logArea.rows = 4;
    this.logArea.spellcheck = false;
    this.panel.body.append(tools, this.canvas, this.counts, this.logArea);
  }

  setMode(mode: PaintMode): void {
    this.mode = mode;
    for (const r of this.radios) r.checked = r.value === mode;
  }

  /** Redraws when something changed since the last call. */
  render(session: Session): void {
    const item = this.item;
    const dpr = window.devicePixelRatio || 1;
    const dark = darkScheme();
    const s = this.seen;
    if (item.revision !== s.revision || this.mode !== s.mode || session.running !== s.running || dpr !== s.dpr || dark !== s.dark) {
      const c = item.run.counts;
      const finished = item.finished;
      const blink = Math.floor(c.steps / 10) % 2 === 0 ? 1 : 2;
      drawChart(this.canvas, CANVAS_WIDTH, CANVAS_HEIGHT, {
        elements: item.run.elements,
        maxValue: this.maxValue,
        mode: this.mode,
        lastStep: item.lastStep,
        finished,
        tickIndicator: !finished && c.steps > 0 ? blink : 0,
      });
      const state = finished ? "finished" : c.steps === 0 ? "ready" : session.running ? "running" : "paused";
      this.counts.textContent = `${state} \u00b7 steps ${c.steps} \u00b7 compares ${c.comparisons} \u00b7 swaps ${c.swaps} \u00b7 writes ${c.writes}`;
      s.revision = item.revision;
      s.mode = this.mode;
      s.running = session.running;
      s.dpr = dpr;
      s.dark = dark;
    }
    if (item.log.length !== s.logLength) {
      // newest entry on top, like the old log
      this.logArea.value = item.log
        .map((e) => `${clock(e.time)}  ${e.text}`)
        .reverse()
        .join("\n");
      s.logLength = item.log.length;
    }
  }
}
