import { test } from "node:test";
import assert from "node:assert/strict";
import { ElementGenerator, SCENARIOS, seeded, isScenario } from "../src/core/index.ts";

const sorted = (a: number[]) => [...a].sort((x, y) => x - y);

test("Scenario1 is reversed sorted and respects MaxValue", () => {
  const g = new ElementGenerator(30, 100, seeded(1));
  const a = g.fill("Scenario1");
  assert.equal(a.length, 30);
  assert.deepEqual(a, sorted(a).reverse());
  assert.equal(Math.max(...a), 100);
  assert.ok(Math.min(...a) >= 1);
});

test("Scenario2 gives random values in 1..MaxValue, new for every call", () => {
  const g = new ElementGenerator(50, 200, seeded(2));
  const a = g.fill("Scenario2");
  const b = g.fill("Scenario2");
  assert.equal(a.length, 50);
  assert.ok(a.every((x) => Number.isInteger(x) && x >= 1 && x <= 200));
  assert.notDeepEqual(a, b);
});

test("Scenario3 is the same for every call until new common data is made", () => {
  const g = new ElementGenerator(20, 100, seeded(3));
  const a = g.fill("Scenario3");
  const b = g.fill("Scenario3");
  assert.deepEqual(a, b);
  assert.notStrictEqual(a, b, "every window gets its own copy");
  g.newCommonData();
  assert.notDeepEqual(g.fill("Scenario3"), a);
});

test("Scenario4 is a permutation of the evenly spaced values, different each call", () => {
  const g = new ElementGenerator(40, 400, seeded(4));
  const a = g.fill("Scenario4");
  const b = g.fill("Scenario4");
  assert.deepEqual(sorted(a), sorted(b));
  assert.deepEqual(sorted(a), g.fill("Scenario1").reverse());
  assert.notDeepEqual(a, b);
  assert.notDeepEqual(a, sorted(a));
});

test("Scenario5 is common and a permutation", () => {
  const g = new ElementGenerator(40, 400, seeded(5));
  const a = g.fill("Scenario5");
  assert.deepEqual(a, g.fill("Scenario5"));
  assert.deepEqual(sorted(a), g.fill("Scenario1").reverse());
});

test("common data follows a new count", () => {
  const g = new ElementGenerator(10, 100, seeded(6));
  assert.equal(g.fill("Scenario3").length, 10);
  g.setCount(25);
  assert.equal(g.fill("Scenario3").length, 25);
  assert.equal(g.fill("Scenario5").length, 25);
});

test("the last element takes part in shuffling (old generator never moved it)", () => {
  const moved = new Set<number>();
  for (let seed = 0; seed < 200; seed++) {
    const a = new ElementGenerator(10, 10, seeded(seed)).fill("Scenario4");
    moved.add(a.indexOf(10));
  }
  assert.ok(moved.has(9));
});

test("a MaxValue smaller than Count still gives values from 1", () => {
  const a = new ElementGenerator(10, 3, seeded(7)).fill("Scenario1");
  assert.equal(a.length, 10);
  assert.ok(a.every((x) => x >= 1 && x <= 3));
});

test("invalid numbers are rejected", () => {
  assert.throws(() => new ElementGenerator(0, 100), RangeError);
  assert.throws(() => new ElementGenerator(1.5, 100), RangeError);
  assert.throws(() => new ElementGenerator(5000, 100), RangeError);
  assert.throws(() => new ElementGenerator(10, 0), RangeError);
});

test("scenario names", () => {
  assert.deepEqual([...SCENARIOS], ["Scenario1", "Scenario2", "Scenario3", "Scenario4", "Scenario5"]);
  assert.ok(isScenario("Scenario3"));
  assert.ok(!isScenario("Scenario6"));
});
