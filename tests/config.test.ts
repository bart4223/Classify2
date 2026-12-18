import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseConfig,
  checkConfig,
  configHelp,
  tickMilliseconds,
  ALGORITHMS,
  SCENARIOS,
  DEFAULT_COUNT,
  DEFAULT_MAX_VALUE,
  DEFAULT_TICK_INTERVAL,
  ElementGenerator,
  SortRun,
  getAlgorithm,
  seeded,
} from "../src/core/index.ts";
import type { ClassifyConfig } from "../src/core/index.ts";

const sample = (n: string) => readFileSync(new URL(`../samples/sample${n}.xml`, import.meta.url), "utf8");

function ok(xml: string) {
  const r = parseConfig(xml);
  assert.ok(r.ok, r.ok ? "" : r.errors.join("\n"));
  return r;
}
function bad(xml: string): string[] {
  const r = parseConfig(xml);
  assert.ok(!r.ok, "expected errors");
  return r.ok ? [] : r.errors;
}
const wrap = (inner: string) => `<ClassifyManager>${inner}</ClassifyManager>`;
const item = (alg = "BubbleSortAlgorithm", scen = "Scenario2") =>
  `<Item><SortAlgorithm>${alg}</SortAlgorithm><Scenario>${scen}</Scenario></Item>`;

const expected: Record<string, ClassifyConfig> = {
  "01": {
    name: "SAMPLE01",
    description: "Sample 01",
    count: 30,
    maxValue: 100,
    tickGenerator: { enabled: true, interval: 5 },
    items: [{ algorithm: "BubbleSortAlgorithm", scenario: "Scenario4" }],
  },
  "02": {
    name: "SAMPLE02",
    description: "Sample 02",
    count: 30,
    maxValue: 400,
    tickGenerator: { enabled: true, interval: 5 },
    items: [
      { algorithm: "BubbleSortAlgorithm", scenario: "Scenario5" },
      { algorithm: "QuickSortAlgorithm", scenario: "Scenario5" },
    ],
  },
  "03": {
    name: "SAMPLE03",
    description: "Sample 03",
    count: 40,
    maxValue: 300,
    tickGenerator: { enabled: true, interval: 5 },
    items: [
      { algorithm: "BubbleSortAlgorithm", scenario: "Scenario1" },
      { algorithm: "MergeSortAlgorithm", scenario: "Scenario1" },
      { algorithm: "SelectSortAlgorithm", scenario: "Scenario1" },
      { algorithm: "QuickSortAlgorithm", scenario: "Scenario1" },
    ],
  },
  "04": {
    name: "SAMPLE04",
    description: "Sample 04",
    count: 20,
    maxValue: 200,
    tickGenerator: { enabled: true, interval: 5 },
    items: [
      { algorithm: "SlowSortAlgorithm", scenario: "Scenario3" },
      { algorithm: "BubbleSortAlgorithm", scenario: "Scenario3" },
      { algorithm: "QuickSortAlgorithm", scenario: "Scenario3" },
    ],
  },
};

for (const n of ["01", "02", "03", "04"]) {
  test(`old sample${n}.xml loads unchanged`, () => {
    const r = ok(sample(n));
    assert.deepEqual(r.config, expected[n]);
    assert.deepEqual(r.warnings, []);
  });

  test(`sample ${n}: every item sorts its data`, () => {
    const { config } = ok(sample(n));
    const gen = new ElementGenerator(config.count, config.maxValue, seeded(Number(n)));
    for (const it of config.items) {
      const run = new SortRun(getAlgorithm(it.algorithm), gen.fill(it.scenario));
      while (run.next());
      assert.ok(run.finished);
      assert.ok(run.elements.every((x, i, a) => i === 0 || a[i - 1] <= x));
    }
  });
}

test("the tick interval is value x 10 ms", () => {
  assert.equal(tickMilliseconds(ok(sample("01")).config), 50);
});

test("everything but the items is optional and gets the defaults of the old application", () => {
  const { config } = ok(wrap(`<Items>${item()}</Items>`));
  assert.equal(config.name, "");
  assert.equal(config.description, "");
  assert.equal(config.count, DEFAULT_COUNT);
  assert.equal(config.maxValue, DEFAULT_MAX_VALUE);
  assert.deepEqual(config.tickGenerator, { enabled: true, interval: DEFAULT_TICK_INTERVAL });
});

test("step by step mode, values with spaces, any letter case for true/false", () => {
  const { config } = ok(
    wrap(`<TickGenerator><Enabled> FALSE </Enabled><Interval> 12 </Interval></TickGenerator><Items>${item()}</Items>`),
  );
  assert.deepEqual(config.tickGenerator, { enabled: false, interval: 12 });
});

test("the same algorithm may appear more than once, order is kept", () => {
  const { config } = ok(wrap(`<Items>${item("QuickSortAlgorithm", "Scenario1")}${item("BubbleSortAlgorithm")}${item("QuickSortAlgorithm", "Scenario3")}</Items>`));
  assert.deepEqual(config.items.map((i) => `${i.algorithm}/${i.scenario}`), [
    "QuickSortAlgorithm/Scenario1",
    "BubbleSortAlgorithm/Scenario2",
    "QuickSortAlgorithm/Scenario3",
  ]);
});

test("entities and CDATA in the description", () => {
  const { config } = ok(wrap(`<Description>Bubble &amp; Quick</Description><Name><![CDATA[<N>]]></Name><Items>${item()}</Items>`));
  assert.equal(config.description, "Bubble & Quick");
  assert.equal(config.name, "<N>");
});

test("wrong root element and broken XML", () => {
  assert.deepEqual(bad("<Other/>"), ["Wrong root element <Other>, expected <ClassifyManager>"]);
  const e = bad("<ClassifyManager>\n<Items>\n</ClassifyManager>");
  assert.match(e[0], /^The XML is not valid: Expected <\/Items> but found <\/ClassifyManager> \(line 3\)$/);
  assert.match(bad("")[0], /not valid.*empty/);
  assert.match(bad("hello")[0], /not valid/);
});

test("no items", () => {
  assert.match(bad(wrap(""))[0], /at least one <Item>/);
  assert.match(bad(wrap("<Items/>"))[0], /at least one <Item>/);
});

test("unknown algorithm and scenario name what is available", () => {
  const a = bad(wrap(`<Items>${item("BogoSort", "Scenario2")}</Items>`));
  assert.equal(a.length, 1);
  assert.match(a[0], /Item 1: unknown sort algorithm "BogoSort"/);
  for (const alg of ALGORITHMS) assert.ok(a[0].includes(alg.name));
  const s = bad(wrap(`<Items>${item("BubbleSortAlgorithm", "Scenario9")}</Items>`));
  assert.match(s[0], /Item 1: unknown scenario "Scenario9"/);
  for (const sc of SCENARIOS) assert.ok(s[0].includes(sc));
});

test("missing algorithm or scenario inside an item", () => {
  const e = bad(wrap(`<Items><Item><Scenario>Scenario1</Scenario></Item><Item><SortAlgorithm>BubbleSortAlgorithm</SortAlgorithm></Item><Item/></Items>`));
  assert.equal(e.length, 4);
  assert.match(e[0], /Item 1: <SortAlgorithm> is missing/);
  assert.match(e[1], /Item 2: <Scenario> is missing/);
  assert.match(e[2], /Item 3: <SortAlgorithm> is missing/);
  assert.match(e[3], /Item 3: <Scenario> is missing/);
});

test("bad numbers are refused instead of becoming 0 like in the old application", () => {
  const num = (inner: string) => bad(wrap(`${inner}<Items>${item()}</Items>`));
  assert.match(num("<ElementGenerator><Count>abc</Count></ElementGenerator>")[0], /ElementGenerator\/Count> must be a whole number from 1 to 1000, got "abc"/);
  assert.match(num("<ElementGenerator><Count>0</Count></ElementGenerator>")[0], /Count/);
  assert.match(num("<ElementGenerator><Count>1001</Count></ElementGenerator>")[0], /Count/);
  assert.match(num("<ElementGenerator><Count>-5</Count></ElementGenerator>")[0], /Count/);
  assert.match(num("<ElementGenerator><Count>1.5</Count></ElementGenerator>")[0], /Count/);
  assert.match(num("<ElementGenerator><Count></Count></ElementGenerator>")[0], /Count/);
  assert.match(num("<ElementGenerator><MaxValue>0</MaxValue></ElementGenerator>")[0], /MaxValue/);
  assert.match(num("<TickGenerator><Interval>0</Interval></TickGenerator>")[0], /Interval/);
  assert.match(num("<TickGenerator><Interval>5000</Interval></TickGenerator>")[0], /Interval/);
  assert.match(num("<TickGenerator><Enabled>yes</Enabled></TickGenerator>")[0], /Enabled> must be true or false, got "yes"/);
});

test("all problems are reported together, with line numbers", () => {
  const xml = `<ClassifyManager>
<ElementGenerator><Count>x</Count></ElementGenerator>
<TickGenerator><Interval>0</Interval></TickGenerator>
<Items>
<Item><SortAlgorithm>Nope</SortAlgorithm><Scenario>Scenario1</Scenario></Item>
</Items>
</ClassifyManager>`;
  const e = bad(xml);
  assert.equal(e.length, 3);
  assert.match(e[0], /Count.*line 2/);
  assert.match(e[1], /Interval.*line 3/);
  assert.match(e[2], /Nope.*line 5/);
});

test("warnings for unknown elements, doubles and values that must repeat", () => {
  const r = ok(
    wrap(`<Intervall>5</Intervall><ElementGenerator><Count>10</Count><Count>20</Count><MaxValue>5</MaxValue></ElementGenerator><Items>${item()}</Items>`),
  );
  assert.equal(r.config.count, 10, "the first one is used, like in the old application");
  assert.equal(r.warnings.length, 3);
  assert.match(r.warnings.join("\n"), /Unknown element <Intervall> in <ClassifyManager>/);
  assert.match(r.warnings.join("\n"), /<Count> appears more than once/);
  assert.match(r.warnings.join("\n"), /MaxValue \(5\) is smaller than Count \(10\)/);
});

test("help text lists every algorithm, scenario and the limits", () => {
  const h = configHelp();
  for (const a of ALGORITHMS) assert.ok(h.includes(a.name), a.name);
  for (const s of SCENARIOS) assert.ok(h.includes(s), s);
  assert.match(h, /1 to 1000/);
});

test("the new samples 05 to 10 are valid (sample 10 only notes its repeated values)", () => {
  for (const n of ["05", "06", "07", "08", "09", "10"]) {
    const r = parseConfig(sample(n));
    assert.ok(r.ok, `sample ${n}`);
    if (!r.ok) continue;
    // sample 10 has fewer different values than elements on purpose
    assert.equal(r.warnings.length, n === "10" ? 1 : 0, `sample ${n}`);
    assert.equal(checkConfig(r.config).errors.length, 0, `sample ${n}`);
  }
});
