import { test } from "node:test";
import assert from "node:assert/strict";
import { logFileName, logText, parseConfig, Session, seeded } from "../src/core/index.ts";

const xml = `<ClassifyManager><Description>Demo</Description>
<ElementGenerator><Count>8</Count><MaxValue>50</MaxValue></ElementGenerator>
<Items><Item><SortAlgorithm>BubbleSortAlgorithm</SortAlgorithm><Scenario>Scenario2</Scenario></Item></Items></ClassifyManager>`;

test("logFileName uses only letters, digits and dashes", () => {
  const n = logFileName(new Date(2026, 11, 13, 16, 5, 3).getTime());
  assert.equal(n, "Classify-log-20261213-160503.txt");
});

test("logText lists each window with counters and log lines, oldest first", () => {
  const r = parseConfig(xml);
  assert.ok(r.ok);
  let t = new Date(2026, 11, 13, 9, 0, 0).getTime();
  const s = new Session(r.config, { random: seeded(1), now: () => (t += 1000), progressEvery: 0 });
  while (!s.allFinished) s.tick();
  const text = logText(s, "Demo", new Date(2026, 11, 13, 9, 30, 0).getTime());
  const lines = text.split("\n");
  assert.equal(lines[0], "Classify log - Demo");
  assert.equal(lines[1], "Saved 2026-12-13 09:30:00");
  assert.match(text, /== BubbleSort-Algorithm \(Scenario2\) ==/);
  assert.match(text, /^sorted, steps \d+, compares \d+, swaps \d+, writes 0$/m);
  const start = lines.findIndex((l) => l.includes("Start sort of 8 elements"));
  const end = lines.findIndex((l) => l.includes("End sort of 8 elements"));
  assert.ok(start > 0 && end > start);
  assert.match(lines[start], /^09:00:\d\d  Start/);
});

test("logText says so when a window has no entries", () => {
  const r = parseConfig(xml);
  assert.ok(r.ok);
  const s = new Session(r.config, { random: seeded(1), progressEvery: 0 });
  s.clearLog();
  const text = logText(s, "x", 0);
  assert.match(text, /not finished/);
  assert.match(text, /\(no log entries\)/);
});
