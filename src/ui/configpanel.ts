import { configHelp, parseConfig, tickMilliseconds } from "../core/index.ts";
import type { ClassifyConfig } from "../core/index.ts";
import { SAMPLES } from "../samples.ts";
import { Panel } from "./panel.ts";

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const pad2 = (n: number): string => String(n).padStart(2, "0");

/** The configuration window of the old application: samples, text area, load, help and log. */
export class ConfigPanel {
  readonly panel: Panel;
  /** Called after a configuration was read successfully. */
  onLoaded: (config: ClassifyConfig, hadWarnings: boolean) => void = () => {};
  /** Text of the last configuration that loaded without errors ("" before). */
  loadedXml = "";
  private readonly xml: HTMLTextAreaElement;
  private readonly logArea: HTMLTextAreaElement;
  private readonly summary: HTMLDivElement;

  constructor(workspace: HTMLElement, template: HTMLTemplateElement) {
    this.panel = new Panel(workspace, { width: 640, title: "Classify-Configuration" });
    this.panel.body.append(template.content.cloneNode(true));
    const q = <T extends HTMLElement>(sel: string): T => {
      const el = this.panel.body.querySelector<T>(sel);
      if (!el) throw new Error(`${sel} is missing in the configuration template`);
      return el;
    };
    this.xml = q<HTMLTextAreaElement>(".cfg-xml");
    this.logArea = q<HTMLTextAreaElement>(".cfg-log");
    this.summary = q<HTMLDivElement>(".cfg-summary");

    for (const s of SAMPLES) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = `Sample ${s.id}`;
      b.addEventListener("click", () => this.submitSample(s.id));
      q(".cfg-samples").append(b);
    }

    const help = q<HTMLDivElement>(".cfg-help");
    help.textContent = configHelp();
    q("[data-act=help]").addEventListener("click", () => {
      help.style.display = help.style.display === "block" ? "none" : "block";
    });

    // no accept filter on purpose, so files with any extension stay visible
    const file = q<HTMLInputElement>(".cfg-file");
    q("[data-act=file]").addEventListener("click", () => file.click());
    file.addEventListener("change", async () => {
      const f = file.files?.[0];
      file.value = "";
      if (!f) return;
      try {
        this.xml.value = await f.text();
        this.log(`File ${f.name} opened...`);
      } catch (e) {
        this.log(`Could not read ${f.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    });

    q("[data-act=load]").addEventListener("click", () => this.load());
  }

  /** Puts a sample into the text area (not loaded yet). False when there is no such sample. */
  submitSample(id: string): boolean {
    const s = SAMPLES.find((x) => x.id === id);
    if (!s) return false;
    this.xml.value = s.xml;
    this.log(`Configuration Sample ${s.id} submitted...`);
    return true;
  }

  /** Puts a configuration text into the text area and loads it. Returns whether it was valid. */
  loadText(xml: string): boolean {
    this.xml.value = xml;
    return this.load();
  }

  /** Loads whatever the text area holds now. Returns whether it was valid. */
  loadCurrent(): boolean {
    return this.load();
  }

  log(text: string): void {
    const d = new Date();
    const t = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    this.logArea.value = `${t}  ${text}` + (this.logArea.value ? `\n${this.logArea.value}` : "");
  }

  private load(): boolean {
    const text = this.xml.value;
    const result = parseConfig(text);
    for (const w of result.warnings) this.log(`Warning: ${w}`);
    if (!result.ok) {
      for (const e of [...result.errors].reverse()) this.log(`Error: ${e}`);
      this.log("No valid config available!");
      return false;
    }
    const c = result.config;
    const tick = c.tickGenerator.enabled
      ? `tick generator, every ${tickMilliseconds(c)} ms`
      : "step by step";
    this.summary.innerHTML =
      `<b>${esc(c.description || c.name || "(unnamed)")}</b>: ${c.count} elements (1 to ${c.maxValue}), ${esc(tick)}, ${c.items.length} windows`;
    this.log(`Configuration ${c.description || c.name || "(unnamed)"} loaded with ${c.items.length} sort environments...`);
    this.loadedXml = text;
    this.onLoaded(c, result.warnings.length > 0);
    return true;
  }
}
