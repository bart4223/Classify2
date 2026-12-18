import { ALGORITHMS, findAlgorithm } from "./algorithms.ts";
import { MAX_COUNT, SCENARIOS, SCENARIO_DESCRIPTIONS, isScenario } from "./generator.ts";
import type { Scenario } from "./generator.ts";
import { parseXml, XmlError } from "./xml.ts";
import type { XmlElement } from "./xml.ts";

export const DEFAULT_COUNT = 42;
export const DEFAULT_MAX_VALUE = 400;
export const DEFAULT_TICK_ENABLED = true;
export const DEFAULT_TICK_INTERVAL = 5;
export const MAX_TICK_INTERVAL = 1000;
export const MAX_MAX_VALUE = 1_000_000;
/** One tick interval unit in milliseconds ("Interval = Value * 10ms"). */
export const TICK_UNIT_MS = 10;

export type ItemConfig = { algorithm: string; scenario: Scenario };

export type ClassifyConfig = {
  name: string;
  description: string;
  count: number;
  maxValue: number;
  tickGenerator: { enabled: boolean; interval: number };
  items: ItemConfig[];
};

export type ConfigResult =
  | { ok: true; config: ClassifyConfig; warnings: string[] }
  | { ok: false; errors: string[]; warnings: string[] };

export function tickMilliseconds(config: ClassifyConfig): number {
  return config.tickGenerator.interval * TICK_UNIT_MS;
}

/**
 * Reads a configuration in the format of the old Classify (root <ClassifyManager>).
 * Every problem is collected, so the user sees all of them at once.
 * Missing optional parts get the defaults of the old application.
 */
export function parseConfig(xml: string): ConfigResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  let root: XmlElement;
  try {
    root = parseXml(xml);
  } catch (e) {
    if (e instanceof XmlError) return { ok: false, errors: [`The XML is not valid: ${e.message}`], warnings };
    throw e;
  }
  if (root.name !== "ClassifyManager") {
    return { ok: false, errors: [`Wrong root element <${root.name}>, expected <ClassifyManager>`], warnings };
  }

  /** The first child with this name; warns about children that are unknown or given twice. */
  function checkChildren(el: XmlElement, known: string[], repeatable?: string): void {
    const seen = new Set<string>();
    for (const c of el.children) {
      if (!known.includes(c.name)) {
        warnings.push(`Unknown element <${c.name}> in <${el.name}> is ignored (line ${c.line})`);
      } else if (c.name !== repeatable) {
        if (seen.has(c.name)) warnings.push(`<${c.name}> appears more than once in <${el.name}>, only the first is used (line ${c.line})`);
        seen.add(c.name);
      }
    }
  }
  const child = (el: XmlElement | undefined, name: string): XmlElement | undefined =>
    el?.children.find((c) => c.name === name);

  function wholeNumber(el: XmlElement | undefined, path: string, fallback: number, min: number, max: number): number {
    if (!el) return fallback;
    const text = el.text.trim();
    if (!/^\d+$/.test(text) || Number(text) < min || Number(text) > max) {
      errors.push(`<${path}> must be a whole number from ${min} to ${max}, got "${text}" (line ${el.line})`);
      return fallback;
    }
    return Number(text);
  }

  checkChildren(root, ["Name", "Description", "ElementGenerator", "TickGenerator", "Items"]);

  const name = child(root, "Name")?.text.trim() ?? "";
  const description = child(root, "Description")?.text.trim() ?? "";

  const gen = child(root, "ElementGenerator");
  if (gen) checkChildren(gen, ["Count", "MaxValue"]);
  const count = wholeNumber(child(gen, "Count"), "ElementGenerator/Count", DEFAULT_COUNT, 1, MAX_COUNT);
  const maxValue = wholeNumber(child(gen, "MaxValue"), "ElementGenerator/MaxValue", DEFAULT_MAX_VALUE, 1, MAX_MAX_VALUE);
  if (maxValue < count) {
    warnings.push(`MaxValue (${maxValue}) is smaller than Count (${count}), so values will repeat`);
  }

  const tick = child(root, "TickGenerator");
  if (tick) checkChildren(tick, ["Enabled", "Interval"]);
  let enabled = DEFAULT_TICK_ENABLED;
  const enabledEl = child(tick, "Enabled");
  if (enabledEl) {
    const text = enabledEl.text.trim().toLowerCase();
    if (text === "true") enabled = true;
    else if (text === "false") enabled = false;
    else errors.push(`<TickGenerator/Enabled> must be true or false, got "${enabledEl.text.trim()}" (line ${enabledEl.line})`);
  }
  const interval = wholeNumber(child(tick, "Interval"), "TickGenerator/Interval", DEFAULT_TICK_INTERVAL, 1, MAX_TICK_INTERVAL);

  const items: ItemConfig[] = [];
  const itemsEl = child(root, "Items");
  if (itemsEl) checkChildren(itemsEl, ["Item"], "Item");
  const itemEls = itemsEl?.children.filter((c) => c.name === "Item") ?? [];
  if (itemEls.length === 0) errors.push("<Items> needs at least one <Item>");
  itemEls.forEach((el, index) => {
    const label = `Item ${index + 1}`;
    checkChildren(el, ["SortAlgorithm", "Scenario"]);
    const algEl = child(el, "SortAlgorithm");
    const scenEl = child(el, "Scenario");
    const algName = algEl?.text.trim() ?? "";
    const scenName = scenEl?.text.trim() ?? "";
    let good = true;
    if (!algEl || algName === "") {
      errors.push(`${label}: <SortAlgorithm> is missing (line ${el.line})`);
      good = false;
    } else if (!findAlgorithm(algName)) {
      errors.push(`${label}: unknown sort algorithm "${algName}" (line ${algEl.line}). Available: ${ALGORITHMS.map((a) => a.name).join(", ")}`);
      good = false;
    }
    if (!scenEl || scenName === "") {
      errors.push(`${label}: <Scenario> is missing (line ${el.line})`);
      good = false;
    } else if (!isScenario(scenName)) {
      errors.push(`${label}: unknown scenario "${scenName}" (line ${scenEl.line}). Available: ${SCENARIOS.join(", ")}`);
      good = false;
    }
    if (good) items.push({ algorithm: algName, scenario: scenName as Scenario });
  });

  if (errors.length > 0) return { ok: false, errors, warnings };
  return { ok: true, config: { name, description, count, maxValue, tickGenerator: { enabled, interval }, items }, warnings };
}

/** The help text, built from the same tables the parser uses, so it cannot get out of date. */
export function configHelp(): string {
  const algs = ALGORITHMS.map((a) => `                ${a.name}\n                    ${a.description}`).join("\n");
  const scen = SCENARIOS.map((s) => `                ${s} = ${SCENARIO_DESCRIPTIONS[s]}`).join("\n");
  return `This document describes the configuration of Classify.

These elements are available inside <ClassifyManager>:
1. <Name> and <Description>
    Name and description of the sample (both optional)
2. <ElementGenerator> (optional)
    2.1. <Count>
        Count of generated elements, 1 to ${MAX_COUNT} (default ${DEFAULT_COUNT})
    2.2. <MaxValue>
        Maximum value of generated elements (default ${DEFAULT_MAX_VALUE})
3. <TickGenerator> (optional)
    3.1. <Enabled>
        true = driven by the tick generator, false = step by step (default ${DEFAULT_TICK_ENABLED})
    3.2. <Interval>
        Interval = value * ${TICK_UNIT_MS} ms, 1 to ${MAX_TICK_INTERVAL} (default ${DEFAULT_TICK_INTERVAL})
4. <Items>
    One or more <Item>, one window each:
    4.1. <SortAlgorithm>
        Name of the sort algorithm. Available:
${algs}
    4.2. <Scenario>
        Describes the start data of the window. Available:
${scen}

Load a sample and customize your Classify adventure.`;
}
