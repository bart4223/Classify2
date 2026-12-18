import { ALGORITHMS, DEFAULT_TICK_INTERVAL, SCENARIO_DESCRIPTIONS, SCENARIOS } from "../core/index.ts";
import type { ClassifyConfig, Scenario } from "../core/index.ts";

/** A form for the configuration: general values and one row per window. read() and fill() convert to and from a config. */
export class ConfigEditor {
  readonly el: HTMLDivElement;
  private readonly name = this.input("text");
  private readonly description = this.input("text");
  private readonly count = this.input("number");
  private readonly maxValue = this.input("number");
  private readonly tick = this.input("checkbox");
  private readonly interval = this.input("number");
  private readonly rows = document.createElement("div");

  constructor() {
    this.el = document.createElement("div");
    this.el.className = "cfg-edit";
    this.el.hidden = true;
    this.description.style.width = "100%";
    const grid = document.createElement("div");
    grid.className = "ed-grid";
    const field = (label: string, control: HTMLElement): void => {
      const l = document.createElement("label");
      l.append(`${label} `, control);
      grid.append(l);
    };
    field("Name", this.name);
    field("Count", this.count);
    field("Max value", this.maxValue);
    field("Interval (x 10 ms)", this.interval);
    field("Tick generator", this.tick);
    const desc = document.createElement("label");
    desc.className = "ed-wide";
    desc.append("Description ", this.description);
    this.rows.className = "ed-rows";
    const add = document.createElement("button");
    add.type = "button";
    add.textContent = "Add window";
    add.addEventListener("click", () => this.addRow("BubbleSortAlgorithm", "Scenario3"));
    this.el.append(grid, desc, this.rows, add);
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

  private input(type: string): HTMLInputElement {
    const i = document.createElement("input");
    i.type = type;
    if (type === "number") i.style.width = "70px";
    return i;
  }

  private addRow(algorithm: string, scenario: string): void {
    const row = document.createElement("div");
    row.className = "ed-row";
    const alg = document.createElement("select");
    for (const a of ALGORITHMS) {
      const o = document.createElement("option");
      o.value = a.name;
      o.textContent = a.title;
      o.title = a.description;
      alg.append(o);
    }
    alg.value = algorithm;
    const scen = document.createElement("select");
    for (const s of SCENARIOS) {
      const o = document.createElement("option");
      o.value = s;
      o.textContent = `${s} - ${SCENARIO_DESCRIPTIONS[s]}`;
      scen.append(o);
    }
    scen.value = scenario;
    const del = document.createElement("button");
    del.type = "button";
    del.textContent = "Remove";
    del.addEventListener("click", () => row.remove());
    row.append(alg, scen, del);
    this.rows.append(row);
  }
}
