import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_SAVED_XML, OFF_STATE, parseState, SaveGate, STATE_VERSION, stateToSave } from "../src/core/persist.ts";
import type { SavedState } from "../src/core/persist.ts";

const on: SavedState = { version: STATE_VERSION, restore: true, xml: "<a/>", tickEnabled: false, interval: 7, modern: true };

test("parseState accepts a good state and rejects wrong shapes", () => {
  assert.deepEqual(parseState({ ...on }), on);
  for (const bad of [null, undefined, 5, "x", [], {}, { ...on, version: 2 }, { ...on, restore: "yes" }]) {
    assert.equal(parseState(bad), null);
  }
});

test("parseState repairs single broken fields", () => {
  assert.equal(parseState({ ...on, interval: 99999 })!.interval, 1000);
  assert.equal(parseState({ ...on, interval: -3 })!.interval, 1);
  assert.equal(parseState({ ...on, interval: 2.6 })!.interval, 3);
  assert.equal(parseState({ ...on, interval: NaN })!.interval, 5);
  assert.equal(parseState({ ...on, interval: "7" })!.interval, 5);
  assert.equal(parseState({ ...on, tickEnabled: 1 })!.tickEnabled, true);
  assert.equal(parseState({ ...on, modern: "yes" })!.modern, false);
  assert.equal(parseState({ ...on, modern: undefined })!.modern, false);
  assert.equal(parseState({ ...on, xml: 42 })!.xml, "");
  assert.equal(parseState({ ...on, xml: "x".repeat(MAX_SAVED_XML + 1) })!.xml, "");
});

test("with restore off nothing but the flag is kept", () => {
  assert.deepEqual(stateToSave({ ...on, restore: false }), OFF_STATE);
  assert.deepEqual(stateToSave(on), on);
  assert.equal(stateToSave({ ...on, xml: "x".repeat(MAX_SAVED_XML + 1) }).xml, "");
});

test("SaveGate writes only changes", async () => {
  const written: string[] = [];
  const gate = new SaveGate(async (j) => void written.push(j));
  await gate.request(on);
  await gate.request({ ...on });
  assert.equal(written.length, 1);
  await gate.request({ ...on, interval: 8 });
  assert.equal(written.length, 2);
  await gate.request({ ...on, restore: false });
  await gate.request({ ...on, restore: false, xml: "different but ignored" });
  assert.equal(written.length, 3);
  assert.deepEqual(JSON.parse(written[2]), OFF_STATE);
});

test("SaveGate does not write what the store already holds", async () => {
  const written: string[] = [];
  const gate = new SaveGate(async (j) => void written.push(j), on);
  await gate.request(on);
  assert.equal(written.length, 0);
  await gate.request({ ...on, tickEnabled: true });
  assert.equal(written.length, 1);
});

test("SaveGate never overlaps writes and writes the newest state afterwards", async () => {
  let running = 0;
  let maxRunning = 0;
  const written: string[] = [];
  let release!: () => void;
  const first = new Promise<void>((r) => (release = r));
  let n = 0;
  const gate = new SaveGate(async (j) => {
    running++;
    maxRunning = Math.max(maxRunning, running);
    if (n++ === 0) await first;
    written.push(j);
    running--;
  });
  const p1 = gate.request({ ...on, interval: 1 });
  const p2 = gate.request({ ...on, interval: 2 });
  const p3 = gate.request({ ...on, interval: 3 });
  release();
  await Promise.all([p1, p2, p3]);
  assert.equal(maxRunning, 1);
  assert.deepEqual(written.map((j) => JSON.parse(j).interval), [1, 3]);
});

test("SaveGate survives a failing write and tries again with the next request", async () => {
  let fail = true;
  const written: string[] = [];
  const gate = new SaveGate(async (j) => {
    if (fail) throw new Error("offline");
    written.push(j);
  });
  await gate.request(on);
  assert.equal(gate.failures, 1);
  assert.equal(written.length, 0);
  fail = false;
  await gate.request(on);
  assert.equal(written.length, 1);
});
