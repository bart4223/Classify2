import {
  ALGORITHMS,
  checkConfig,
  DEFAULT_TICK_INTERVAL,
  MAX_COUNT,
  MAX_MAX_VALUE,
  MAX_TICK_INTERVAL,
  SCENARIO_DESCRIPTIONS,
  SCENARIOS,
  TICK_UNIT_MS,
} from "../core/index.ts";
import type { ClassifyConfig, Scenario } from "../core/index.ts";

/**
 * A form for the configuration: general values and one row per window. It helps while editing:
 * every field says what it means and its limits, every window row describes its algorithm and
 * scenario, and a status line checks the whole form after each change. read() and fill() convert
 * to and from a config.
 */
export class ConfigEditor {
  readonly el: HTMLDivElement;
  private readonly name = this.input("text");
  private readonly description = this.input("text");
  private readonly count = this.input("number");
  private readonly maxValue = this.input("number");
  private readonly tick = this.input("checkbox");
  private readonly interval = this.input("number");
  private readonly ms = document.createElement("span");
  private readonly rows = document.createElement("div");
  private readonly status = document.createElement("div");
  private readonly fields: Record<"count" | "maxValue" | "interval", HTMLInputElement> = {
    count: this.count,
    maxValue: this.maxValue,
    interval: this.interval,
  };

  constructor() {
    this.el = document.createElement("div");
    this.el.className = "cfg-edit";
    this.el.hidden = true;
    this.description.style.width = "100%";
    const grid = document.createElement("div");
    grid.className = "ed-grid";
    const field = (label: string, control: HTMLElement, hint: string, extra?: HTMLElement): void => {
      const l = document.createElement("label");
      l.title = hint;
      l.append(`${label} `, control);
      if (extra) l.append(" ", extra);
      const h = document.createElement("small");
      h.className = "ed-hint";
      h.textContent = hint;
      const box = document.createElement("div");
      box.className = "ed-field";
      box.append(l, h);
      grid.append(box);
    };
    field("Name", this.name, "Short name, used for the saved file.");
    field("Count", this.count, `How many elements each window sorts, 1 to ${MAX_COUNT}.`);
    field("Max value", this.maxValue, `Largest value of an element, 1 to ${MAX_MAX_VALUE}. Better not below Count.`);
    field("Tick generator", this.tick, "On: Run steps by itself. Off: step by step with Step.");
    field("Interval", this.interval, `Time between two ticks in units of ${TICK_UNIT_MS} ms, 1 to ${MAX_TICK_INTERVAL}.`, this.ms);
    const desc = document.createElement("label");
    desc.className = "ed-wide";
    desc.append("Description ", this.description);
    const rowsHead = document.createElement("div");
    rowsHead.className = "ed-title";
    rowsHead.textContent = "Windows (one per algorithm; the same algorithm may appear with different scenarios)";
    this.rows.className = "ed-rows";
    const add = document.createElement("button");
    add.type = "button";
    add.textContent = "Add window";
    add.addEventListener("click", () => {
      this.addRow("BubbleSortAlgorithm", "Scenario3");
      this.update();
    });
    this.status.className = "ed-status";
    this.status.setAttribute("role", "status");
    this.el.append(grid, desc, rowsHead, this.rows, add, this.status);
    // one place for all changes: every edit in the form re-checks it
    this.el.addEventListener("input", () => this.update());
    this.el.addEventListener("change", () => this.update());
    this.fill(ConfigEditor.defaults());
  }

  static defaults(): ClassifyConfig {
    return {
      name: "MyConfig",
      description: "My configuration",
      count: 30,
      maxValue: 100,
      tickGenerator: { enabled: true, interval: DEFAULT_TICK_INTERVAL },
      items: [
        { algorithm: "BubbleSortAlgorithm", scenario: "Scenario3" },
        { algorithm: "QuickSortAlgorithm", scenario: "Scenario3" },
      ],
    };
  }

  fill(c: ClassifyConfig): void {
    this.name.value = c.name;
    this.description.value = c.description;
    this.count.value = String(c.count);
    this.maxValue.value = String(c.maxValue);
    this.tick.checked = c.tickGenerator.enabled;
    this.interval.value = String(c.tickGenerator.interval);
    this.rows.replaceChildren();
    for (const it of c.items) this.addRow(it.algorithm, it.scenario);
    this.update();
  }

  /** The values of the form. Numbers that are not numbers stay NaN, so the reader reports them with a line number. */
  read(): ClassifyConfig {
    const items: ClassifyConfig["items"] = [];
    for (const row of Array.from(this.rows.children)) {
      const [alg, scen] = Array.from(row.querySelectorAll("select"));
      items.push({ algorithm: alg.value, scenario: scen.value as Scenario });
    }
    const num = (el: HTMLInputElement): number => (el.value.trim() === "" ? Number.NaN : Number(el.value));
    return {
      name: this.name.value,
      description: this.description.value,
      count: num(this.count),
      maxValue: num(this.maxValue),
      tickGenerator: { enabled: this.tick.checked, interval: num(this.interval) },
      items,
    };
  }

  /** Checks the form and shows the result: marked fields, milliseconds, the status line. */
  update(): void {
    const c = this.read();
    const check = checkConfig(c);
    for (const [key, el] of Object.entries(this.fields)) {
      el.classList.toggle("bad", check.errors.some((e) => e.field === key));
    }
    this.ms.textContent = Number.isFinite(c.tickGenerator.interval) ? `= ${c.tickGenerator.interval * TICK_UNIT_MS} ms` : "";
    this.status.replaceChildren();
    const line = (cls: string, text: string): void => {
      const d = document.createElement("div");
      d.className = cls;
      d.textContent = text;
      this.status.append(d);
    };
    if (check.errors.length === 0) {
      line("ok", `Fine: ${c.items.length} window${c.items.length === 1 ? "" : "s"}, ${c.count} elements, values up to ${c.maxValue}.`);
    }
    for (const e of check.errors) line("err", e.text);
    for (const w of check.warnings) line("warn", `Note: ${w}`);
    this.updateRows();
  }

  private input(type: string): HTMLInputElement {
    const i = document.createElement("input");
    i.type = type;
    if (type === "number") i.style.width = "70px";
    return i;
  }

  private addRow(algorithm: string, scenario: string, before?: Element | null): HTMLDivElement {
    const row = document.createElement("div");
    row.className = "ed-row";
    const alg = document.createElement("select");
    for (const a of ALGORITHMS) {
      const o = document.createElement("option");
      o.value = a.name;
      o.textContent = a.title;
      alg.append(o);
    }
    alg.value = algorithm;
    const scen = document.createElement("select");
    for (const s of SCENARIOS) {
      const o = document.createElement("option");
      o.value = s;
      o.textContent = s;
      scen.append(o);
    }
    scen.value = scenario;
    const tools = document.createElement("span");
    tools.className = "ed-tools-row";
    const tool = (text: string, tip: string, act: () => void): void => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.title = tip;
      b.addEventListener("click", act);
      tools.append(b);
    };
    tool("Up", "Move this window up", () => {
      const prev = row.previousElementSibling;
      if (prev) prev.before(row);
      this.update();
    });
    tool("Down", "Move this window down", () => {
      const next = row.nextElementSibling;
      if (next) next.after(row);
      this.update();
    });
    tool("Copy", "Add a copy of this window below", () => {
      this.addRow(alg.value, scen.value, row.nextElementSibling);
      this.update();
    });
    tool("Remove", "Remove this window", () => {
      row.remove();
      this.update();
    });
    const info = document.createElement("small");
    info.className = "ed-info";
    row.append(alg, scen, tools, info);
    if (before) before.before(row);
    else this.rows.append(row);
    return row;
  }

  /** Each window row explains its algorithm and scenario; the buttons at the ends are switched off where they do nothing. */
  private updateRows(): void {
    const rows = Array.from(this.rows.children) as HTMLDivElement[];
    rows.forEach((row, i) => {
      const [alg, scen] = Array.from(row.querySelectorAll("select"));
      const a = ALGORITHMS.find((x) => x.name === alg.value);
      const info = row.querySelector<HTMLElement>(".ed-info");
      if (info) info.textContent = `${i + 1}. ${a?.description ?? ""} - ${SCENARIO_DESCRIPTIONS[scen.value as Scenario] ?? ""}`;
      const [up, down, , remove] = Array.from(row.querySelectorAll("button"));
      up.disabled = i === 0;
      down.disabled = i === rows.length - 1;
      remove.disabled = rows.length === 1;
    });
  }
}
