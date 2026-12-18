import { test } from "node:test";
import assert from "node:assert/strict";
import { compareRows, Session, seeded } from "../src/core/index.ts";
import type { ClassifyConfig } from "../src/core/index.ts";

const config = (algs: string[]): ClassifyConfig => ({
  name: "T",
  description: "T",
  count: 20,
  maxValue: 100,
  tickGenerator: { enabled: true, interval: 5 },
  items: algs.map((algorithm) => ({ algorithm, scenario: "Scenario3" as never })),
});

test("rows start as ready with no rank and no bar", () => {
  const s = new Session(config(["BubbleSortAlgorithm", "QuickSortAlgorithm"]), { random: seeded(41) });
  const rows = compareRows(s);
  assert.deepEqual(rows.map((r) => r.state), ["ready", "ready"]);
  assert.deepEqual(rows.map((r) => r.rank), [null, null]);
  assert.deepEqual(rows.map((r) => r.share), [0, 0]);
  assert.equal(rows[0].title, "BubbleSort-Algorithm");
  assert.equal(rows[0].seconds, null);
});

test("while running the longest window has the full bar, finished windows get ranks", () => {
  const s = new Session(config(["BubbleSortAlgorithm", "QuickSortAlgorithm", "HeapSortAlgorithm"]), { random: seeded(42) });
  s.start();
  s.tick();
  assert.deepEqual(compareRows(s).map((r) => r.state), ["running", "running", "running"]);
  assert.ok(compareRows(s).every((r) => r.share === 1));
  while (!s.allFinished) s.tick();
  const rows = compareRows(s);
  assert.ok(rows.every((r) => r.state === "finished" && r.rank !== null));
  const steps = rows.map((r) => r.steps);
  const best = rows[steps.indexOf(Math.min(...steps))];
  assert.equal(best.rank, 1);
  assert.equal(rows[steps.indexOf(Math.max(...steps))].share, 1);
  assert.ok(rows.every((r) => r.steps === r.comparisons + r.swaps + r.writes));
  assert.ok(rows.every((r) => r.seconds !== null && r.seconds >= 0));
});

test("equal step counts share a rank and the next rank is skipped", () => {
  const s = new Session(config(["BubbleSortAlgorithm", "BubbleSortAlgorithm", "QuickSortAlgorithm"]), { random: seeded(43) });
  while (!s.allFinished) s.tick();
  const rows = compareRows(s);
  assert.equal(rows[0].steps, rows[1].steps);
  assert.equal(rows[0].rank, rows[1].rank);
  assert.equal(rows[2].rank, 1);
  assert.equal(rows[0].rank, 2);
});

test("the paused state shows after stop", () => {
  const s = new Session(config(["BubbleSortAlgorithm"]), { random: seeded(44) });
  s.tick();
  assert.equal(compareRows(s)[0].state, "paused");
});
