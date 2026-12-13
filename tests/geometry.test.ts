import { test } from "node:test";
import assert from "node:assert/strict";
import { barHeight, chartArea, columnsFor, placePanels, slot } from "../src/ui/geometry.ts";

test("slots fill the chart area without gaps and without overflow", () => {
  const area = chartArea(400, 260);
  for (const count of [1, 7, 30, 1000]) {
    let end = area.x;
    for (let i = 0; i < count; i++) {
      const s = slot(i, count, area);
      assert.ok(Math.abs(s.x - end) < 1e-9, `slot ${i} of ${count} starts where the last one ended`);
      end = s.x + s.w;
    }
    assert.ok(Math.abs(end - (area.x + area.w)) < 1e-6);
  }
});

test("bar height is proportional, at least one pixel, and capped at the area", () => {
  const area = chartArea(400, 260);
  assert.equal(barHeight(100, 100, area), area.h);
  assert.equal(barHeight(50, 100, area), area.h / 2);
  assert.equal(barHeight(0, 100, area), 1);
  assert.equal(barHeight(500, 100, area), area.h);
  assert.equal(barHeight(5, 0, area), 1);
});

test("chart area stays positive for tiny canvases", () => {
  const a = chartArea(5, 5);
  assert.ok(a.w >= 1 && a.h >= 1);
});

test("windows are placed left to right, then down", () => {
  assert.equal(columnsFor(1000, 420, 12), 2);
  assert.equal(columnsFor(1300, 420, 12), 3);
  assert.equal(columnsFor(100, 420, 12), 1);
  const p = placePanels(5, 900, 420, 440, 12);
  assert.deepEqual(p, [
    { x: 0, y: 0 },
    { x: 432, y: 0 },
    { x: 0, y: 452 },
    { x: 432, y: 452 },
    { x: 0, y: 904 },
  ]);
});
