import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALGORITHMS,
  SCENARIOS,
  ElementGenerator,
  SortRun,
  getAlgorithm,
  findAlgorithm,
  seeded,
} from "../src/core/index.ts";
import type { Step } from "../src/core/index.ts";

const sorted = (a: readonly number[]) => [...a].sort((x, y) => x - y);

function runAll(name: string, input: number[]): { run: SortRun; steps: Step[] } {
  const run = new SortRun(getAlgorithm(name), input);
  const steps: Step[] = [];
  for (let s = run.next(); s; s = run.next()) steps.push(s);
  return { run, steps };
}

const sizes = [1, 2, 3, 5, 17, 30, 40];

for (const alg of ALGORITHMS) {
  test(`${alg.name} sorts every scenario and size`, () => {
    for (const scenario of SCENARIOS) {
      for (const n of sizes) {
        const input = new ElementGenerator(n, 100, seeded(n * 7)).fill(scenario);
        const { run } = runAll(alg.name, input);
        assert.ok(run.finished);
        assert.deepEqual([...run.elements], sorted(input), `${scenario}, ${n} elements`);
      }
    }
  });

  test(`${alg.name} handles duplicates, sorted input and all-equal input`, () => {
    const cases = [[3, 1, 3, 1, 2, 2, 3], [1, 2, 3, 4, 5, 6], [7, 7, 7, 7], [9, 8, 7, 6, 5, 4, 3, 2, 1]];
    for (const input of cases) {
      const { run } = runAll(alg.name, input);
      assert.deepEqual([...run.elements], sorted(input), input.join(","));
    }
  });

  test(`${alg.name}: the steps alone describe everything the algorithm did`, () => {
    // The algorithm sorts its own private array, the SortRun only replays the steps.
    // Both must end up identical.
    const input = new ElementGenerator(30, 100, seeded(11)).fill("Scenario2");
    const own = [...input];
    for (const _ of alg.run(own)) void _;
    const { run } = runAll(alg.name, input);
    assert.deepEqual([...run.elements], own);
  });

  test(`${alg.name} does not touch the input and gives the same steps twice`, () => {
    const input = new ElementGenerator(20, 100, seeded(12)).fill("Scenario2");
    const copy = [...input];
    const a = runAll(alg.name, input).steps;
    const b = runAll(alg.name, input).steps;
    assert.deepEqual(input, copy);
    assert.deepEqual(a, b);
  });

  test(`${alg.name}: counters add up and stepping back undoes everything`, () => {
    const input = new ElementGenerator(25, 100, seeded(13)).fill("Scenario4");
    const { run, steps } = runAll(alg.name, input);
    const c = run.counts;
    assert.equal(c.steps, steps.length);
    assert.equal(c.comparisons, steps.filter((s) => s.kind === "compare").length);
    assert.equal(c.swaps, steps.filter((s) => s.kind === "swap").length);
    assert.equal(c.writes, steps.filter((s) => s.kind === "write").length);
    assert.equal(c.steps, c.comparisons + c.swaps + c.writes);

    while (run.canGoBack) run.back();
    assert.deepEqual([...run.elements], input);
    assert.deepEqual({ ...run.counts }, { comparisons: 0, swaps: 0, writes: 0, steps: 0 });
    assert.ok(!run.finished);

    // forward again replays the remembered steps
    const again: Step[] = [];
    for (let s = run.next(); s; s = run.next()) again.push(s);
    assert.deepEqual(again, steps);
    assert.deepEqual([...run.elements], sorted(input));
    assert.deepEqual({ ...run.counts }, c);
  });
}

test("bubble sort steps for [2, 1]", () => {
  const { steps } = runAll("BubbleSortAlgorithm", [2, 1]);
  assert.deepEqual(steps, [
    { kind: "compare", i: 0, j: 1 },
    { kind: "swap", i: 0, j: 1 },
  ]);
});

test("insertion sort of sorted input needs n-1 comparisons and writes nothing", () => {
  const { run } = runAll("InsertSortAlgorithm", [1, 2, 3, 4, 5, 6]);
  assert.equal(run.counts.comparisons, 5);
  assert.equal(run.counts.writes, 0);
});

test("selection sort always makes n(n-1)/2 comparisons", () => {
  for (const scenario of SCENARIOS) {
    const input = new ElementGenerator(12, 50, seeded(14)).fill(scenario);
    assert.equal(runAll("SelectSortAlgorithm", input).run.counts.comparisons, 66);
  }
});

test("the bubble variants need fewer comparisons on sorted input", () => {
  const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const plain = runAll("BubbleSortAlgorithm", input).run.counts.comparisons;
  const two = runAll("BubbleSortStepIIAlgorithm", input).run.counts.comparisons;
  const three = runAll("BubbleSortStepIIIAlgorithm", input).run.counts.comparisons;
  assert.equal(plain, 45);
  assert.equal(two, 9);
  assert.equal(three, 9);
});

test("bubble III never needs more comparisons than bubble II, which never needs more than bubble", () => {
  for (let seed = 0; seed < 20; seed++) {
    const input = new ElementGenerator(30, 100, seeded(seed)).fill("Scenario2");
    const plain = runAll("BubbleSortAlgorithm", input).run.counts.comparisons;
    const two = runAll("BubbleSortStepIIAlgorithm", input).run.counts.comparisons;
    const three = runAll("BubbleSortStepIIIAlgorithm", input).run.counts.comparisons;
    assert.ok(three <= two && two <= plain, `seed ${seed}: ${three} ${two} ${plain}`);
  }
});

test("quick sort beats bubble sort on random data, slow sort is the worst", () => {
  const input = new ElementGenerator(40, 300, seeded(15)).fill("Scenario3");
  const steps = (name: string) => runAll(name, input).run.counts.steps;
  assert.ok(steps("QuickSortAlgorithm") < steps("BubbleSortAlgorithm"));
  assert.ok(steps("MergeSortAlgorithm") < steps("BubbleSortAlgorithm"));
  assert.ok(steps("SlowSortAlgorithm") > steps("BubbleSortAlgorithm"));
});

test("old sample sizes finish in reasonable time (sample 04: slow sort with 20 elements)", () => {
  const input = new ElementGenerator(20, 200, seeded(16)).fill("Scenario3");
  const t = Date.now();
  const { run } = runAll("SlowSortAlgorithm", input);
  assert.ok(run.finished);
  assert.ok(Date.now() - t < 5000);
});

test("a history limit drops old steps but the sort still finishes correctly", () => {
  const input = new ElementGenerator(30, 100, seeded(17)).fill("Scenario2");
  const run = new SortRun(getAlgorithm("BubbleSortAlgorithm"), input, { historyLimit: 100 });
  let n = 0;
  while (run.next()) n++;
  assert.ok(n > 100);
  assert.ok(run.finished);
  assert.deepEqual([...run.elements], sorted(input));
  assert.equal(run.counts.steps, n);
  let back = 0;
  while (run.back()) back++;
  assert.ok(back <= 100, "can only go back as far as the history reaches");
});

test("reset starts again from the start data", () => {
  const input = [3, 2, 1];
  const run = new SortRun(getAlgorithm("QuickSortAlgorithm"), input);
  while (run.next());
  run.reset();
  assert.deepEqual([...run.elements], input);
  assert.equal(run.counts.steps, 0);
  assert.ok(!run.finished);
  while (run.next());
  assert.deepEqual([...run.elements], [1, 2, 3]);
});

test("algorithm lookup", () => {
  assert.equal(ALGORITHMS.length, 13);
  assert.equal(findAlgorithm("Nope"), undefined);
  assert.throws(() => getAlgorithm("Nope"), /Unknown sort algorithm "Nope"/);
  for (const a of ALGORITHMS) assert.equal(getAlgorithm(a.name), a);
});

test("the new algorithms: step counts that show their character", () => {
  const input = new ElementGenerator(40, 300, seeded(21)).fill("Scenario3");
  const steps = (name: string) => runAll(name, input).run.counts;
  // radix sort never compares, it writes only
  assert.equal(steps("RadixSortAlgorithm").comparisons, 0);
  assert.equal(steps("RadixSortAlgorithm").swaps, 0);
  assert.ok(steps("RadixSortAlgorithm").writes > 0);
  // the n log n sorts beat the quadratic ones on random data
  for (const fast of ["HeapSortAlgorithm", "ShellSortAlgorithm"]) {
    assert.ok(steps(fast).steps < steps("BubbleSortAlgorithm").steps, fast);
    assert.ok(steps(fast).steps < steps("GnomeSortAlgorithm").steps, fast);
  }
  // cocktail needs no more comparisons than... a full bubble sort
  assert.ok(steps("CocktailSortAlgorithm").comparisons <= steps("BubbleSortAlgorithm").comparisons);
});

test("gnome, cocktail, shell and heap sort sorted input with few steps", () => {
  const sortedInput = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(runAll("GnomeSortAlgorithm", sortedInput).run.counts.steps, 9);
  assert.equal(runAll("CocktailSortAlgorithm", sortedInput).run.counts.swaps, 0);
  assert.equal(runAll("ShellSortAlgorithm", sortedInput).run.counts.swaps, 0);
  assert.equal(runAll("RadixSortAlgorithm", [1, 2, 3, 4, 5, 6, 7, 8, 9]).run.counts.steps, 0);
});

test("radix sort handles zero and numbers of different length", () => {
  const { run } = runAll("RadixSortAlgorithm", [305, 0, 7, 1000, 42, 42, 999]);
  assert.deepEqual([...run.elements], [0, 7, 42, 42, 305, 999, 1000]);
});
