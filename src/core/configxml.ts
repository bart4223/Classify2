// Writes a configuration back to the XML format of the old Classify, so what the editor builds can be
// saved and loaded again (also by the old application).

import type { ClassifyConfig } from "./config.ts";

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
