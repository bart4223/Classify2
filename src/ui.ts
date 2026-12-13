import { ALGORITHMS, ElementGenerator, SCENARIOS, SCENARIO_DESCRIPTIONS, SortRun } from "./core/index.ts";
import type { Scenario } from "./core/index.ts";

// Phase 1 only has this small self-check page. The real UI follows in phase 3.

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Element #${id} is missing in page.html`);
  return el as T;
};

const scenarioSelect = $<HTMLSelectElement>("scenario");
for (const s of SCENARIOS) {
  const o = document.createElement("option");
  o.value = s;
  o.textContent = `${s} - ${SCENARIO_DESCRIPTIONS[s]}`;
  scenarioSelect.append(o);
}
scenarioSelect.value = "Scenario3";

function runAll(): void {
  const out = $("out");
  try {
    const generator = new ElementGenerator(Number($<HTMLInputElement>("count").value), Number($<HTMLInputElement>("max").value));
    const scenario = scenarioSelect.value as Scenario;
    // common scenarios need new data once per run, the same data goes to all algorithms
    generator.newCommonData();
    const rows = ALGORITHMS.map((alg) => {
      const input = generator.fill(scenario);
      const run = new SortRun(alg, input);
      while (run.next());
      const sortedOk = run.elements.every((x, i, a) => i === 0 || a[i - 1] <= x);
      return `<tr class="${sortedOk ? "ok" : "bad"}"><td>${alg.name}</td><td>${run.counts.comparisons}</td><td>${run.counts.swaps}</td><td>${run.counts.writes}</td><td>${run.counts.steps}</td><td>${sortedOk ? "sorted" : "NOT SORTED"}</td></tr>`;
    });
    out.innerHTML = `<table><tr><th>Algorithm</th><th>Comparisons</th><th>Swaps</th><th>Writes</th><th>Steps</th><th>Result</th></tr>${rows.join("")}</table>`;
  } catch (e) {
    out.textContent = e instanceof Error ? e.message : String(e);
  }
}

$("run").addEventListener("click", runAll);
runAll();
