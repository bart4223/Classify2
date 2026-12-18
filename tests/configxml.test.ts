import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ALGORITHMS, configFileName, configToXml, parseConfig, SCENARIOS } from "../src/core/index.ts";
import type { ClassifyConfig } from "../src/core/index.ts";

const load = (xml: string): ClassifyConfig => {
  const r = parseConfig(xml);
  assert.ok(r.ok, r.ok ? "" : r.errors.join("; "));
  return r.ok ? r.config : (undefined as never);
};

test("the four old samples survive a round trip through configToXml", () => {
  for (const n of ["01", "02", "03", "04"]) {
    const c = load(readFileSync(new URL(`../samples/sample${n}.xml`, import.meta.url), "utf8"));
    assert.deepEqual(load(configToXml(c)), c, `sample ${n}`);
  }
});

test("special characters in name and description are escaped and come back unchanged", () => {
  const c: ClassifyConfig = {
    name: `A&B <x> "y" 'z'`,
    description: "1 < 2 && 3 > 2",
    count: 10,
    maxValue: 50,
    tickGenerator: { enabled: false, interval: 7 },
    items: [{ algorithm: "HeapSortAlgorithm", scenario: "Scenario5" }],
  };
  const xml = configToXml(c);
  assert.ok(!xml.includes("<x>"));
  assert.deepEqual(load(xml), c);
});

test("empty name and description work, and every algorithm and scenario can be written", () => {
  const c: ClassifyConfig = {
    name: "",
    description: "",
    count: 5,
    maxValue: 9,
    tickGenerator: { enabled: true, interval: 1000 },
    items: ALGORITHMS.flatMap((a) => SCENARIOS.map((s) => ({ algorithm: a.name, scenario: s }))),
  };
  assert.deepEqual(load(configToXml(c)), c);
});

test("a bad number written by the editor is found by the reader, with a line number", () => {
  const c: ClassifyConfig = {
    name: "x",
    description: "x",
    count: Number.NaN,
    maxValue: 9,
    tickGenerator: { enabled: true, interval: 5 },
    items: [{ algorithm: "BubbleSortAlgorithm", scenario: "Scenario1" }],
  };
  const r = parseConfig(configToXml(c));
  assert.ok(!r.ok);
  assert.match(r.errors.join("\n"), /line 6/);
});

test("configFileName gives a safe .xml.txt name", () => {
  assert.equal(configFileName({ name: "SAMPLE01", description: "" }), "SAMPLE01.xml.txt");
  assert.equal(configFileName({ name: "", description: "My test: 1/2" }), "My-test-1-2.xml.txt");
  assert.equal(configFileName({ name: "äöü", description: "" }), "Classify.xml.txt");
  assert.equal(configFileName({ name: "", description: "" }), "Classify.xml.txt");
});
