import { test } from "node:test";
import assert from "node:assert/strict";
import { COMMANDS } from "../src/core/commands.ts";
import type { AppActions } from "../src/core/commands.ts";

function fake(loaded = true): { a: AppActions; calls: string[] } {
  const calls: string[] = [];
  const rec = (name: string) => (...x: unknown[]): string => {
    calls.push([name, ...x.map(String)].join(" "));
    return `did ${name}`;
  };
  const a: AppActions = {
    sampleIds: () => ["1", "2", "3", "4"],
    loadSample: rec("sample"),
    loadConfig: rec("load"),
    showConfig: () => void calls.push("config"),
    openEditor: () => void calls.push("editor"),
    saveConfig: rec("saveconfig"),
    loaded: () => loaded,
    windowTitles: () => ["Bubble sort", "Quick sort"],
    run: rec("run"),
    stop: rec("stop"),
    step: rec("step"),
    back: rec("back"),
    init: rec("init"),
    setInterval: rec("interval"),
    setTick: rec("tick"),
    setMode: rec("mode"),
    clearLog: rec("clearlog"),
    showCompare: () => void calls.push("compare"),
    showAll: () => void calls.push("show"),
    closeAll: () => void calls.push("close"),
    setRestore: rec("restore"),
    setLook: rec("look"),
    saveLog: rec("savelog"),
    status: () => "status text",
  };
  return { a, calls };
}

test("every command has help text and a unique name", () => {
  const help = COMMANDS.helpText();
  assert.equal(help.split("\n").length, COMMANDS.names.length);
  for (const n of COMMANDS.names) assert.ok(COMMANDS.find(n)!.help.length > 5, n);
});

test("commands reach the application", () => {
  const { a, calls } = fake();
  assert.equal(COMMANDS.execute(a, "run").text, "did run");
  assert.equal(COMMANDS.execute(a, "step").text, "did step");
  assert.equal(COMMANDS.execute(a, "step 25").text, "did step");
  assert.equal(COMMANDS.execute(a, "back").text, "did back");
  assert.equal(COMMANDS.execute(a, "back 3").text, "did back");
  assert.equal(COMMANDS.execute(a, "interval 10").text, "did interval");
  assert.equal(COMMANDS.execute(a, "tick off").text, "did tick");
  assert.equal(COMMANDS.execute(a, "mode point 2").text, "did mode");
  assert.equal(COMMANDS.execute(a, "mode BAR").text, "did mode");
  assert.equal(COMMANDS.execute(a, "restore on").text, "did restore");
  assert.equal(COMMANDS.execute(a, "sample 3").text, "did sample");
  assert.equal(COMMANDS.execute(a, "look MODERN").text, "did look");
  assert.equal(COMMANDS.execute(a, "saveconfig").text, "did saveconfig");
  assert.equal(COMMANDS.execute(a, "editor").ok, true);
  assert.deepEqual(calls, [
    "run", "step 1", "step 25", "back 1", "back 3", "interval 10", "tick false", "mode point 2", "mode bar undefined", "restore true", "sample 3", "look true", "saveconfig", "editor",
  ]);
});

test("bad arguments are refused before the application is touched", () => {
  const { a, calls } = fake();
  for (const line of ["back 0", "back x", "step 0", "step x", "step 100001", "interval 0", "interval 1001", "interval 1.5", "tick maybe",
    "look fancy", "look", "mode line", "mode bar 3", "mode bar 0", "restore", "sample", "step 1 2"]) {
    assert.equal(COMMANDS.execute(a, line).ok, false, line);
  }
  assert.deepEqual(calls, []);
});

test("commands that need windows say so when nothing is loaded", () => {
  const { a, calls } = fake(false);
  for (const line of ["run", "stop", "step", "back", "init", "interval 5", "tick on", "mode bar", "windows", "compare", "clearlog", "show", "close", "savelog"]) {
    const r = COMMANDS.execute(a, line);
    assert.equal(r.ok, false, line);
    assert.match(r.text, /Nothing loaded yet/);
  }
  assert.equal(COMMANDS.execute(a, "status").ok, true);
  assert.equal(COMMANDS.execute(a, "restore on").ok, true);
  assert.equal(COMMANDS.execute(a, "sample 1").ok, true);
  assert.deepEqual(calls, ["restore true", "sample 1"]);
  assert.equal(COMMANDS.execute(a, "editor").ok, true);
  assert.equal(COMMANDS.execute(a, "saveconfig").ok, true);
});

test("windows lists numbered titles; help works for one command", () => {
  const { a } = fake();
  assert.equal(COMMANDS.execute(a, "windows").text, "1  Bubble sort\n2  Quick sort");
  assert.match(COMMANDS.execute(a, "help mode").text, /^mode bar\|point \[window\]/);
  assert.equal(COMMANDS.execute(a, "help nonsense").ok, false);
});

test("completion knows samples, on/off and window numbers", () => {
  const { a } = fake();
  assert.deepEqual(COMMANDS.complete(a, "sample ").options, ["1", "2", "3", "4"]);
  assert.equal(COMMANDS.complete(a, "tick o").options.join(), "on,off");
  assert.equal(COMMANDS.complete(a, "mode po").line, "mode point ");
  assert.deepEqual(COMMANDS.complete(a, "mode bar ").options, ["1", "2"]);
  assert.equal(COMMANDS.complete(a, "help cle").line, "help clearlog ");
});
