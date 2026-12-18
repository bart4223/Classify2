// Writes a configuration back to the XML format of the old Classify, so what the editor builds can be
// saved and loaded again (also by the old application).

import { ALGORITHMS } from "./algorithms.ts";
import { MAX_MAX_VALUE, MAX_TICK_INTERVAL, TICK_UNIT_MS } from "./config.ts";
import type { ClassifyConfig } from "./config.ts";
import { MAX_COUNT, isScenario } from "./generator.ts";

const escapeXml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c] as string);

export function configToXml(c: ClassifyConfig): string {
  const lines = [
    '<?xml version="1.0"?>',
    "<ClassifyManager>",
    `    <Name>${escapeXml(c.name)}</Name>`,
    `    <Description>${escapeXml(c.description)}</Description>`,
    "    <ElementGenerator>",
    `        <Count>${c.count}</Count>`,
    `        <MaxValue>${c.maxValue}</MaxValue>`,
    "    </ElementGenerator>",
    "    <TickGenerator>",
    `        <Enabled>${c.tickGenerator.enabled ? "true" : "false"}</Enabled>`,
    `        <Interval>${c.tickGenerator.interval}</Interval>`,
    "    </TickGenerator>",
    "    <Items>",
  ];
  for (const it of c.items) {
    lines.push(
      "        <Item>",
      `            <SortAlgorithm>${escapeXml(it.algorithm)}</SortAlgorithm>`,
      `            <Scenario>${escapeXml(it.scenario)}</Scenario>`,
      "        </Item>",
    );
  }
  lines.push("    </Items>", "</ClassifyManager>", "");
  return lines.join("\n");
}

/**
 * A file name for the saved configuration. Saving files only allows some extensions and xml is not
 * among them, so the file is a text file: Name.xml.txt (the file dialog of Load has no filter,
 * so it opens such a file as it is).
 */
export function configFileName(c: Pick<ClassifyConfig, "name" | "description">): string {
  const base = (c.name || c.description || "Classify").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return `${base || "Classify"}.xml.txt`;
}

export type ConfigIssue = { field: "count" | "maxValue" | "interval" | "items"; text: string };
export type ConfigCheck = { errors: ConfigIssue[]; warnings: string[] };

const isWhole = (n: number, min: number, max: number): boolean => Number.isInteger(n) && n >= min && n <= max;

/**
 * Checks a configuration the way the reader would, but with plain sentences and without line numbers,
 * for the live hints of the editor. Errors block loading and saving, warnings only point at oddities.
 */
export function checkConfig(c: ClassifyConfig): ConfigCheck {
  const errors: ConfigIssue[] = [];
  const warnings: string[] = [];
  if (!isWhole(c.count, 1, MAX_COUNT)) errors.push({ field: "count", text: `Count must be a whole number from 1 to ${MAX_COUNT}.` });
  if (!isWhole(c.maxValue, 1, MAX_MAX_VALUE)) errors.push({ field: "maxValue", text: `Max value must be a whole number from 1 to ${MAX_MAX_VALUE}.` });
  if (!isWhole(c.tickGenerator.interval, 1, MAX_TICK_INTERVAL)) {
    errors.push({ field: "interval", text: `Interval must be a whole number from 1 to ${MAX_TICK_INTERVAL} (units of ${TICK_UNIT_MS} ms).` });
  }
  if (c.items.length === 0) errors.push({ field: "items", text: "At least one window is needed." });
  c.items.forEach((it, i) => {
    if (!ALGORITHMS.some((a) => a.name === it.algorithm)) errors.push({ field: "items", text: `Window ${i + 1}: unknown algorithm ${it.algorithm}.` });
    if (!isScenario(it.scenario)) errors.push({ field: "items", text: `Window ${i + 1}: unknown scenario ${it.scenario}.` });
  });
  if (isWhole(c.count, 1, MAX_COUNT) && isWhole(c.maxValue, 1, MAX_MAX_VALUE) && c.maxValue < c.count) {
    warnings.push(`Max value (${c.maxValue}) is smaller than Count (${c.count}), so values will repeat.`);
  }
  const seen = new Set<string>();
  for (const it of c.items) {
    const key = `${it.algorithm}/${it.scenario}`;
    if (seen.has(key)) {
      warnings.push(`${it.algorithm} with ${it.scenario} appears more than once. The windows get a number (#2, ...).`);
      break;
    }
    seen.add(key);
  }
  if (c.items.length > 8) warnings.push(`${c.items.length} windows need a lot of room on the screen.`);
  if (c.name.trim() === "" && c.description.trim() === "") warnings.push("Name and description are empty. The saved file is called Classify.xml.txt.");
  return { errors, warnings };
}
