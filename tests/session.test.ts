import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Session, Ticker, SortRun, getAlgorithm, parseConfig, seeded } from "../src/core/index.ts";
import type { ClassifyConfig } from "../src/core/index.ts";

const sample = (n: string): ClassifyConfig => {
  const r = parseConfig(readFileSync(new URL(`../samples/sample${n}.xml`, import.meta.url), "utf8"));
  assert.ok(r.ok);
  return r.ok ? r.config : (undefined as never);
};

function fake() {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => void (t += ms) };
}

const config = (items: string[][], over: Partial<ClassifyConfig> = {}): ClassifyConfig => ({
  name: "T",
  description: "T",
  count: 12,
  maxValue: 100,
  tickGenerator: { enabled: true, interval: 5 },
  items: items.map(([algorithm, scenario]) => ({ algorithm, scenario: scenario as never })),
  ...over,
});

test("sample 04: one window per item, common data is identical", () => {
  const s = new Session(sample("04"), { random: seeded(1) });
  assert.deepEqual(s.items.map((i) => i.title), ["SlowSort-Algorithm", "BubbleSort-Algorithm", "QuickSort-Algorithm"]);
  const [a, b, c] = s.items.map((i) => [...i.run.elements]);
  assert.deepEqual(a, b);
  assert.deepEqual(b, c);
  assert.equal(a.length, 20);
});

test("a tick is one step for every item, and the step counter is the tick counter", () => {
  const s = new Session(sample("04"), { random: seeded(2) });
  for (let i = 1; i <= 25; i++) {
    assert.equal(s.tick(), 3);
    for (const item of s.items) assert.equal(item.run.counts.steps, i);
  }
});

test("items finish at different times, the fast ones stop advancing", () => {
  const s = new Session(sample("04"), { random: seeded(3) });
  let ticks = 0;
  const finishedAt: number[] = [];
  while (!s.allFinished) {
    s.tick();
    ticks++;
    s.items.forEach((item, i) => {
      if (item.finished && finishedAt[i] === undefined) finishedAt[i] = ticks;
    });
    assert.ok(ticks < 10_000);
  }
  assert.ok(finishedAt[2] < finishedAt[1] && finishedAt[1] < finishedAt[0], `quick < bubble < slow: ${finishedAt}`);
  for (const item of s.items) {
    assert.ok(item.run.elements.every((x, i, a) => i === 0 || a[i - 1] <= x));
    assert.equal(item.run.counts.steps, finishedAt[item.index], "no step after the last one");
  }
  assert.equal(s.tick(), 0);
});

test("finished is known right after the last step, not one tick later", () => {
  const s = new Session(config([["BubbleSortAlgorithm", "Scenario1"]], { count: 2 }), { random: seeded(4) });
  assert.ok(!s.items[0].finished);
  s.tick(); // compare
  assert.ok(!s.items[0].finished);
  s.tick(); // swap
  assert.ok(s.items[0].finished);
});

test("running stops by itself when everything is sorted", () => {
  const s = new Session(config([["QuickSortAlgorithm", "Scenario2"], ["MergeSortAlgorithm", "Scenario2"]]), { random: seeded(5) });
  assert.ok(s.start());
  assert.ok(s.running);
  let n = 0;
  while (s.running) {
    s.tick();
    assert.ok(++n < 10_000);
  }
  assert.ok(s.allFinished);
  assert.ok(!s.start(), "nothing left to run");
});

test("start, stop, toggle", () => {
  const s = new Session(sample("01"), { random: seeded(6) });
  assert.ok(!s.running);
  assert.equal(s.toggleRun(), true);
  assert.equal(s.toggleRun(), false);
  s.start();
  s.stop();
  assert.ok(!s.running);
});

test("step by step mode cannot run with the tick generator", () => {
  const s = new Session(config([["BubbleSortAlgorithm", "Scenario2"]], { tickGenerator: { enabled: false, interval: 5 } }));
  assert.ok(!s.tickEnabled);
  assert.ok(!s.start());
  s.tick();
  assert.equal(s.items[0].run.counts.steps, 1);
  s.setTickEnabled(true);
  assert.ok(s.start());
  s.setTickEnabled(false);
  assert.ok(!s.running, "switching to step by step stops the run");
});

test("interval: units of 10 ms, validated", () => {
  const s = new Session(sample("01"));
  assert.equal(s.interval, 5);
  assert.equal(s.tickMs, 50);
  s.setInterval(100);
  assert.equal(s.tickMs, 1000);
  for (const bad of [0, -1, 1.5, 1001, NaN]) assert.throws(() => s.setInterval(bad), RangeError, String(bad));
  assert.equal(s.interval, 100);
});

test("init stops, makes new data, keeps the logs, and common data stays common", () => {
  const s = new Session(config([["BubbleSortAlgorithm", "Scenario3"], ["QuickSortAlgorithm", "Scenario3"], ["BubbleSortAlgorithm", "Scenario5"]]), { random: seeded(7) });
  const before = [...s.items[0].run.elements];
  s.start();
  for (let i = 0; i < 10; i++) s.tick();
  const logLength = s.items[0].log.length;
  s.init();
  assert.ok(!s.running);
  assert.deepEqual([...s.items[0].run.elements], [...s.items[1].run.elements]);
  assert.notDeepEqual([...s.items[0].run.elements], before);
  assert.equal(s.items[0].run.counts.steps, 0);
  assert.equal(s.items[0].lastStep, undefined);
  assert.equal(s.items[0].log.length, logLength);
});

test("titles are numbered when an algorithm appears more than once", () => {
  const s = new Session(config([["QuickSortAlgorithm", "Scenario1"], ["BubbleSortAlgorithm", "Scenario1"], ["QuickSortAlgorithm", "Scenario2"]]));
  assert.deepEqual(s.items.map((i) => i.title), ["QuickSort-Algorithm #1", "BubbleSort-Algorithm", "QuickSort-Algorithm #2"]);
});

test("log: start, progress every 100 steps, time and totals at the end", () => {
  const clock = fake();
  const s = new Session(config([["BubbleSortAlgorithm", "Scenario1"]], { count: 30 }), { random: seeded(8), now: clock.now });
  let ticks = 0;
  while (!s.allFinished) {
    clock.advance(50);
    s.tick();
    ticks++;
  }
  const lines = s.items[0].log.map((e) => e.text);
  assert.equal(lines[0], "Start sort of 30 elements");
  const progress = lines.filter((l) => l.startsWith("Steps so far"));
  assert.equal(progress.length, Math.floor(ticks / 100));
  assert.deepEqual(progress.slice(0, 2), ["Steps so far: 100...", "Steps so far: 200..."]);
  assert.equal(lines.at(-3), `Time used ${((ticks * 50) / 1000).toFixed(1)} seconds`);
  assert.equal(lines.at(-2), `Sort in ${ticks} steps (435 comparisons, 435 swaps, 0 writes)`);
  assert.equal(lines.at(-1), "End sort of 30 elements");
  assert.equal(s.items[0].log[0].time, 1_000_050, "the first entry is stamped with the time of the first tick");
});

test("clear log empties every window", () => {
  const s = new Session(sample("02"), { random: seeded(9) });
  s.tick();
  assert.ok(s.items.every((i) => i.log.length > 0));
  s.clearLog();
  assert.ok(s.items.every((i) => i.log.length === 0));
});

test("a single element is finished from the start", () => {
  const s = new Session(config([["QuickSortAlgorithm", "Scenario2"]], { count: 1 }));
  assert.ok(s.allFinished);
  assert.ok(!s.start());
  assert.equal(s.items[0].log.at(-1)?.text, "End sort of 1 elements");
});

test("revisions change only when something changes", () => {
  const s = new Session(sample("02"), { random: seeded(10) });
  const r0 = s.items[0].revision;
  const sr = s.revision;
  assert.equal(s.items[0].revision, r0);
  s.tick();
  assert.ok(s.items[0].revision > r0);
  assert.equal(s.revision, sr, "a tick alone does not change the session state");
  s.start();
  assert.ok(s.revision > sr);
});

test("SortRun.peek does not apply anything", () => {
  const run = new SortRun(getAlgorithm("BubbleSortAlgorithm"), [2, 1]);
  const p = run.peek();
  assert.deepEqual(p, { kind: "compare", i: 0, j: 1 });
  assert.equal(run.counts.steps, 0);
  assert.equal(run.position, 0);
  assert.deepEqual(run.next(), p);
  run.next();
  assert.ok(run.finished);
  assert.equal(run.peek(), undefined);
  run.back();
  assert.ok(!run.finished);
});

test("ticker: ticks from elapsed time without losing fractions", () => {
  const t = new Ticker();
  assert.deepEqual([16, 16, 16, 16].map((ms) => t.due(ms, 50)), [0, 0, 0, 1]);
  assert.equal(t.due(16, 50), 0, "14 ms were left over, 30 now");
  assert.equal(t.due(20, 50), 1);
});

test("ticker: several ticks per frame when the interval is short", () => {
  const t = new Ticker();
  assert.equal(t.due(16, 10), 1);
  assert.equal(t.due(16, 10), 2);
  assert.equal(t.due(16, 10), 1, "the remainders add up: 6, then 2 left over");
});

test("ticker: a long pause is not caught up", () => {
  const t = new Ticker();
  assert.equal(t.due(60_000, 50), 5);
  assert.equal(t.due(-5, 50), 0);
});

test("ticker: reset drops the remainder, bad intervals are refused", () => {
  const t = new Ticker();
  t.due(40, 50);
  t.reset();
  assert.equal(t.due(20, 50), 0);
  assert.throws(() => t.due(10, 0), RangeError);
});

test("stepBack undoes one tick for every item and tick() goes forward again to the same state", () => {
  const s = new Session(
    config([["BubbleSortAlgorithm", "Scenario3"], ["QuickSortAlgorithm", "Scenario3"]], { count: 12 }),
    { random: seeded(31), progressEvery: 0 },
  );
  const snap = () => s.items.map((i) => [[...i.run.elements], { ...i.run.counts }]);
  assert.equal(s.canStepBack, false);
  assert.equal(s.stepBack(), 0);
  for (let k = 0; k < 7; k++) s.tick();
  const at7 = snap();
  for (let k = 0; k < 3; k++) s.tick();
  const at10 = snap();
  assert.equal(s.ticks, 10);
  assert.equal(s.stepBack(), 2);
  assert.equal(s.stepBack(), 2);
  assert.equal(s.stepBack(), 2);
  assert.equal(s.ticks, 7);
  assert.deepEqual(snap(), at7);
  for (let k = 0; k < 3; k++) s.tick();
  assert.deepEqual(snap(), at10);
  // all the way back
  while (s.canStepBack) s.stepBack();
  assert.equal(s.ticks, 0);
  for (const it of s.items) {
    assert.equal(it.run.counts.steps, 0);
    assert.equal(it.lastStep, undefined);
  }
});

test("items that finished earlier stay finished while the others step back, until the tick count reaches their end", () => {
  const s = new Session(
    config([["QuickSortAlgorithm", "Scenario1"], ["SlowSortAlgorithm", "Scenario1"]], { count: 10 }),
    { random: seeded(32), progressEvery: 0 },
  );
  while (!s.allFinished) s.tick();
  const quickTotal = s.items[0].run.counts.steps;
  const slowTotal = s.items[1].run.counts.steps;
  assert.ok(quickTotal < slowTotal);
  assert.equal(s.ticks, slowTotal);
  s.stepBack();
  assert.equal(s.items[0].run.counts.steps, quickTotal, "quick sort has not moved");
  assert.equal(s.items[1].run.counts.steps, slowTotal - 1);
  while (s.ticks > quickTotal) s.stepBack();
  assert.equal(s.items[0].run.counts.steps, quickTotal);
  s.stepBack();
  assert.equal(s.items[0].run.counts.steps, quickTotal - 1);
  assert.equal(s.items[1].run.counts.steps, quickTotal - 1);
});

test("stepping back and forward logs start and end only once and no progress line twice", () => {
  const clock = fake();
  const s = new Session(config([["BubbleSortAlgorithm", "Scenario1"]], { count: 20 }), {
    random: seeded(33),
    now: clock.now,
    progressEvery: 10,
  });
  while (!s.allFinished) s.tick();
  const lines = () => s.items[0].log.map((e) => e.text);
  const before = lines();
  for (let k = 0; k < 40; k++) s.stepBack();
  while (!s.allFinished) s.tick();
  assert.deepEqual(lines(), before);
  assert.equal(before.filter((t) => t.startsWith("Start sort")).length, 1);
  assert.equal(before.filter((t) => t.startsWith("End sort")).length, 1);
});

test("stepBack stops a running tick generator, init resets the tick count", () => {
  const s = new Session(config([["BubbleSortAlgorithm", "Scenario1"]], { count: 10 }), { random: seeded(34) });
  s.start();
  s.tick();
  s.tick();
  assert.ok(s.running);
  s.stepBack();
  assert.ok(!s.running);
  assert.equal(s.ticks, 1);
  s.init();
  assert.equal(s.ticks, 0);
  assert.equal(s.canStepBack, false);
});

test("the new samples 05 to 10 run to the end and every window is sorted", () => {
  for (const n of ["05", "06", "07", "08", "09", "10"]) {
    const s = new Session(sample(n), { random: seeded(7) });
    for (let i = 0; i < 200000 && s.items.some((x) => !x.finished); i++) s.tick();
    for (const it of s.items) {
      const a = it.run.elements;
      assert.ok(it.finished, `sample ${n} ${it.title}`);
      assert.ok(a.every((v: number, k: number) => k === 0 || a[k - 1] <= v), `sample ${n} ${it.title}`);
    }
  }
});
