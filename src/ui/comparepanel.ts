import { compareRows } from "../core/index.ts";
import type { Session } from "../core/index.ts";
import { Panel } from "./panel.ts";

const HEAD = ["#", "Window", "State", "Steps", "Compares", "Swaps", "Writes", "Time"];

/** The comparison window: all algorithms side by side with counters and a bar for the steps. */
export class ComparePanel {
  readonly panel: Panel;
  private readonly table: HTMLTableElement;
  private seen = "";
  private seenSession: Session | null = null;

  constructor(workspace: HTMLElement) {
    this.panel = new Panel(workspace, { width: 660, title: "Classify-Comparison", subtitle: "fewer steps = better" });
    this.table = document.createElement("table");
    this.table.className = "cmp";
    this.panel.body.append(this.table);
    this.panel.moveTo(36, 56);
    this.panel.hide();
  }

  /** Redraws when something changed since the last call. */
  render(session: Session): void {
    const sig = `${session.items.length}/${session.ticks}/${session.running}/${session.items.reduce((a, i) => a + i.revision, 0)}`;
    if (sig === this.seen && session === this.seenSession) return;
    this.seen = sig;
    this.seenSession = session;
    const rows = compareRows(session);
    const t = this.table;
    t.replaceChildren();
    const head = t.createTHead().insertRow();
    for (const h of HEAD) {
      const th = document.createElement("th");
      th.textContent = h;
      head.append(th);
    }
    const body = t.createTBody();
    for (const r of rows) {
      const tr = body.insertRow();
      if (r.rank === 1) tr.className = "best";
      const cell = (text: string, cls = ""): HTMLTableCellElement => {
        const td = tr.insertCell();
        td.textContent = text;
        if (cls) td.className = cls;
        return td;
      };
      cell(r.rank === null ? "-" : String(r.rank), "num");
      const w = cell(r.title);
      w.title = r.scenario;
      cell(r.state);
      const steps = tr.insertCell();
      steps.className = "bar";
      const fill = document.createElement("div");
      fill.className = "fill";
      fill.style.width = `${Math.round(r.share * 100)}%`;
      const label = document.createElement("span");
      label.textContent = String(r.steps);
      steps.append(fill, label);
      cell(String(r.comparisons), "num");
      cell(String(r.swaps), "num");
      cell(String(r.writes), "num");
      cell(r.seconds === null ? "-" : `${r.seconds.toFixed(1)} s`, "num");
    }
  }
}
