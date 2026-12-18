import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ALGORITHMS, checkConfig, configFileName, configToXml, parseConfig, SCENARIOS } from "../src/core/index.ts";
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



const good = (): ClassifyConfig => ({
  name: "X",
  description: "X",
  count: 20,
  maxValue: 100,
  tickGenerator: { enabled: true, interval: 5 },
  items: [{ algorithm: "BubbleSortAlgorithm", scenario: "Scenario3" }],
});

test("checkConfig: a good configuration has no errors and no warnings", () => {
  assert.deepEqual(checkConfig(good()), { errors: [], warnings: [] });
});

test("checkConfig finds the same errors the reader would, by field", () => {
  const c = good();
  c.count = 0;
  c.maxValue = Number.NaN;
  c.tickGenerator.interval = 1001;
  c.items = [];
  const fields = checkConfig(c).errors.map((e) => e.field);
  assert.deepEqual(fields, ["count", "maxValue", "interval", "items"]);
  for (const bad of [{ count: 1001 }, { count: 1.5 }, { maxValue: 1_000_001 }]) {
    const r = parseConfig(configToXml({ ...good(), ...bad }));
    assert.ok(!r.ok);
    assert.equal(checkConfig({ ...good(), ...bad }).errors.length, 1);
  }
  const ok = { ...good(), count: 1000, maxValue: 1_000_000 };
  assert.ok(parseConfig(configToXml(ok)).ok);
  assert.deepEqual(checkConfig(ok).errors, []);
});

test("checkConfig names unknown algorithms and scenarios with the window number", () => {
  const c = good();
  c.items.push({ algorithm: "NopeSort", scenario: "Scenario9" as never });
  const t = checkConfig(c).errors.map((e) => e.text);
  assert.deepEqual(t, ["Window 2: unknown algorithm NopeSort.", "Window 2: unknown scenario Scenario9."]);
});

test("checkConfig warnings: repeated values, doubles, many windows, empty names", () => {
  const c = good();
  c.maxValue = 10;
  c.items.push({ ...c.items[0] });
  c.name = "";
  c.description = " ";
  const w = checkConfig(c).warnings;
  assert.equal(w.length, 3);
  assert.match(w[0], /smaller than Count/);
  assert.match(w[1], /more than once/);
  assert.match(w[2], /empty/);
  const many = good();
  many.items = Array.from({ length: 9 }, (_, i) => ({ algorithm: "BubbleSortAlgorithm", scenario: (["Scenario1", "Scenario2", "Scenario3", "Scenario4", "Scenario5"] as const)[i % 5] }));
  assert.ok(checkConfig(many).warnings.some((x) => /9 windows/.test(x)));
});
