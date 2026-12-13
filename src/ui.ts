import {
  ElementGenerator,
  SCENARIO_DESCRIPTIONS,
  SortRun,
  configHelp,
  getAlgorithm,
  parseConfig,
  tickMilliseconds,
} from "./core/index.ts";
import type { ClassifyConfig } from "./core/index.ts";
import { SAMPLES } from "./samples.ts";

// Phase 2: the configuration page of the old application (samples, text area, load, help, log).
// The windows with the animation follow in phase 3, until then a table shows each item sorting once.

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Element #${id} is missing in page.html`);
  return el as T;
};
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

const xmlArea = $<HTMLTextAreaElement>("xml");
const logArea = $<HTMLTextAreaElement>("log");

function log(text: string): void {
  const t = new Date().toTimeString().slice(0, 8);
  // newest entry on top, like the old log
  logArea.value = `${t}  ${text}` + (logArea.value ? `\n${logArea.value}` : "");
}

for (const s of SAMPLES) {
  const b = document.createElement("button");
  b.textContent = `Sample ${s.id}`;
  b.addEventListener("click", () => {
    xmlArea.value = s.xml;
    log(`Configuration Sample ${s.id} submitted...`);
  });
  $("sampleButtons").append(b);
}

const help = $("help");
help.textContent = configHelp();
$("helpBtn").addEventListener("click", () => {
  help.style.display = help.style.display === "block" ? "none" : "block";
});

// no accept filter on purpose, so files with any extension stay visible
const fileInput = $<HTMLInputElement>("file");
$("openFile").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  fileInput.value = "";
  if (!file) return;
  try {
    xmlArea.value = await file.text();
    log(`File ${file.name} opened...`);
  } catch (e) {
    log(`Could not read ${file.name}: ${e instanceof Error ? e.message : String(e)}`);
  }
});

function showConfig(config: ClassifyConfig): void {
  const tick = config.tickGenerator.enabled
    ? `tick generator, every ${tickMilliseconds(config)} ms (interval ${config.tickGenerator.interval})`
    : "step by step";
  $("summary").innerHTML = `<dl>
    <dt>Name</dt><dd>${esc(config.name) || "-"}</dd>
    <dt>Description</dt><dd>${esc(config.description) || "-"}</dd>
    <dt>Elements</dt><dd>${config.count}, values 1 to ${config.maxValue}</dd>
    <dt>Run mode</dt><dd>${esc(tick)}</dd>
    <dt>Windows</dt><dd>${config.items.length}</dd></dl>`;

  // one generator per configuration: "common" scenarios hand the same data to every item
  const generator = new ElementGenerator(config.count, config.maxValue);
  generator.newCommonData();
  const rows = config.items.map((item) => {
    const run = new SortRun(getAlgorithm(item.algorithm), generator.fill(item.scenario));
    while (run.next());
    const sorted = run.elements.every((x, i, a) => i === 0 || a[i - 1] <= x);
    const c = run.counts;
    return `<tr class="${sorted ? "ok" : "bad"}"><td>${esc(item.algorithm)}</td><td title="${esc(SCENARIO_DESCRIPTIONS[item.scenario])}">${item.scenario}</td><td>${c.comparisons}</td><td>${c.swaps}</td><td>${c.writes}</td><td>${c.steps}</td><td>${sorted ? "sorted" : "NOT SORTED"}</td></tr>`;
  });
  $("table").innerHTML = `<table><tr><th>Algorithm</th><th>Scenario</th><th>Comparisons</th><th>Swaps</th><th>Writes</th><th>Steps</th><th>Result</th></tr>${rows.join("")}</table>`;
}

function load(): void {
  const result = parseConfig(xmlArea.value);
  for (const w of result.warnings) log(`Warning: ${w}`);
  if (!result.ok) {
    for (const e of [...result.errors].reverse()) log(`Error: ${e}`);
    log("No valid config available!");
    return;
  }
  showConfig(result.config);
  const c = result.config;
  log(`Configuration ${c.description || c.name || "(unnamed)"} loaded with ${c.items.length} sort environments...`);
}

$("load").addEventListener("click", load);
