import { configHelp, configToXml, parseConfig, tickMilliseconds } from "../core/index.ts";
import type { ClassifyConfig } from "../core/index.ts";
import { SAMPLES } from "../samples.ts";
import { ConfigEditor } from "./configeditor.ts";
import { Panel } from "./panel.ts";

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const pad2 = (n: number): string => String(n).padStart(2, "0");

/** The configuration window of the old application: samples, text area, load, help and log. */
export class ConfigPanel {
  readonly panel: Panel;
  /** Called after a configuration was read successfully. */
  onLoaded: (config: ClassifyConfig, hadWarnings: boolean) => void = () => {};
  /** Called when a valid configuration should be saved as a file. */
  onSave: (xml: string, config: ClassifyConfig) => void = () => {};
  /** Text of the last configuration that loaded without errors ("" before). */
  loadedXml = "";
  private readonly xml: HTMLTextAreaElement;
  private readonly logArea: HTMLTextAreaElement;
  private readonly summary: HTMLDivElement;
  private readonly editor = new ConfigEditor();
  private readonly fold = document.createElement("button");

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

    // the editor sits between the buttons and the text
    this.xml.before(this.editor.el);
    const tools = document.createElement("div");
    tools.className = "ed-tools";
    for (const [act, label, tip] of [
      ["fromtext", "From text", "Fill the form from the text below"],
      ["totext", "To text", "Write the form as XML into the text below"],
    ] as const) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.act = act;
      b.textContent = label;
      b.title = tip;
      tools.append(b);
    }
    this.editor.el.append(tools);
    // a click on this button folds the plain text away (or brings it back)
    this.fold.type = "button";
    this.fold.addEventListener("click", () => this.foldText(!this.xml.hidden));
    tools.append(this.fold);
    this.foldText(false);
    q("[data-act=editor]").addEventListener("click", () => this.toggleEditor());
    q("[data-act=save]").addEventListener("click", () => this.saveXml());
    q("[data-act=totext]").addEventListener("click", () => this.formToText());
    q("[data-act=fromtext]").addEventListener("click", () => this.textToForm());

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
        this.syncEditor();
      } catch (e) {
        this.log(`Could not read ${f.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    });

    q("[data-act=load]").addEventListener("click", () => {
      // with the text folded away the form is what the user sees, so it is what gets loaded
      if (this.editorOpen && this.xml.hidden) this.formToText(true);
      this.load();
    });
  }

  get editorOpen(): boolean {
    return !this.editor.el.hidden;
  }

  /** Folds the plain XML text away (shrinks the panel) or shows it again. */
  foldText(hide: boolean): void {
    this.xml.hidden = hide;
    this.fold.textContent = hide ? "\u25B8 Show text" : "\u25BE Hide text";
    this.fold.title = hide ? "Show the plain XML text again" : "Fold the plain XML text away to make the panel smaller";
  }

  /** Opens or closes the editor. Opening fills the form from the text when the text is a valid configuration. */
  toggleEditor(): void {
    this.editor.el.hidden = !this.editor.el.hidden;
    if (!this.editorOpen) this.foldText(false); // without the editor the text is the only way to edit
    if (this.editorOpen && this.xml.value.trim() !== "") this.textToForm(true);
    this.panel.show();
  }

  /** Writes the form as XML into the text area. */
  formToText(quiet = false): void {
    this.xml.value = configToXml(this.editor.read());
    if (!quiet) this.log("Editor values written to the text...");
  }

  /** Fills the form from the text area. Returns whether the text was valid. */
  textToForm(quiet = false): boolean {
    const r = parseConfig(this.xml.value);
    if (!r.ok) {
      if (!quiet) {
        for (const e of [...r.errors].reverse()) this.log(`Error: ${e}`);
        this.log("The text has errors, the editor was not changed.");
      }
      return false;
    }
    this.editor.fill(r.config);
    if (!quiet) this.log("Editor filled from the text...");
    return true;
  }

  /** Saves the configuration as a file, after checking it like a load would. */
  saveXml(): boolean {
    if (this.editorOpen) this.formToText();
    const r = parseConfig(this.xml.value);
    if (!r.ok) {
      for (const e of [...r.errors].reverse()) this.log(`Error: ${e}`);
      this.log("Nothing saved: the configuration has errors.");
      return false;
    }
    this.onSave(this.xml.value, r.config);
    return true;
  }

  /** Puts a sample into the text area (not loaded yet). False when there is no such sample. */
  submitSample(id: string): boolean {
    const s = SAMPLES.find((x) => x.id === id);
    if (!s) return false;
    this.xml.value = s.xml;
    this.log(`Configuration Sample ${s.id} submitted...`);
    this.syncEditor();
    return true;
  }

  /** Keeps an open editor in step with the text area (silently; invalid text leaves the form alone). */
  private syncEditor(): void {
    if (this.editorOpen) this.textToForm(true);
  }

  /** Puts a configuration text into the text area and loads it. Returns whether it was valid. */
  loadText(xml: string): boolean {
    this.xml.value = xml;
    this.syncEditor();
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
