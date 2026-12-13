import { test } from "node:test";
import assert from "node:assert/strict";
import { CommandHistory, CommandTable, commonPrefix, tokenize } from "../src/core/console.ts";

type Ctx = { log: string[]; names: string[] };
const table = new CommandTable<Ctx>([
  { name: "start", usage: "", help: "Start.", run: (c) => (c.log.push("start"), "started") },
  { name: "stop", usage: "", help: "Stop.", run: () => "stopped" },
  { name: "status", usage: "", help: "Status.", run: () => "ok" },
  {
    name: "go",
    usage: "<where> [speed]",
    help: "Go.",
    min: 1,
    max: 2,
    complete: (c, i) => (i === 0 ? c.names : []),
    run: (_c, a) => `go ${a.join(",")}`,
  },
  { name: "boom", usage: "", help: "Fails.", run: () => { throw new Error("kaputt"); } },
]);
const ctx = (): Ctx => ({ log: [], names: ["alpha", "alps", "beta", "my place"] });

test("tokenize splits on spaces and keeps quoted words together", () => {
  assert.deepEqual(tokenize("  a  b "), ["a", "b"]);
  assert.deepEqual(tokenize('go "my place" 3'), ["go", "my place", "3"]);
  assert.deepEqual(tokenize('x ""'), ["x", ""]);
  assert.deepEqual(tokenize(""), []);
});

test("commonPrefix ignores case", () => {
  assert.equal(commonPrefix(["alpha", "ALPS"]), "alp");
  assert.equal(commonPrefix(["alpha", "beta"]), "");
  assert.equal(commonPrefix([]), "");
});

test("execute runs by name, case-insensitive, and by unique abbreviation", () => {
  const c = ctx();
  assert.deepEqual(table.execute(c, "START"), { ok: true, text: "started" });
  assert.equal(table.execute(c, "start x").text, "Usage: start");
  assert.equal(table.execute(c, "sta").ok, false); // start/status
  assert.match(table.execute(c, "sta").text, /ambiguous: start, status/);
  assert.equal(table.execute(c, "stat").text, "ok");
  assert.equal(table.execute(c, "g a").text, "go a");
});

test("execute reports unknown commands, wrong argument counts and thrown errors", () => {
  const c = ctx();
  assert.match(table.execute(c, "nope").text, /Unknown command "nope"/);
  assert.equal(table.execute(c, "go").text, "Usage: go <where> [speed]");
  assert.equal(table.execute(c, "go a b c").ok, false);
  assert.deepEqual(table.execute(c, "boom"), { ok: false, text: "kaputt" });
  assert.deepEqual(table.execute(c, "   "), { ok: true, text: "" });
});

test("help is generated from the table", () => {
  const all = table.helpText();
  assert.match(all, /^boom\s+Fails\./m);
  assert.match(all, /^go <where> \[speed\]\s+Go\./m);
  assert.deepEqual(all.split("\n").map((l) => l.split(" ")[0]), ["boom", "go", "start", "status", "stop"]);
  assert.equal(table.helpText("go"), "go <where> [speed]\n  Go.");
  assert.throws(() => table.helpText("zzz"), /Unknown command/);
});

test("complete: command names", () => {
  const c = ctx();
  assert.deepEqual(table.complete(c, "bo"), { line: "boom ", options: [] });
  assert.deepEqual(table.complete(c, "st"), { line: "st", options: ["start", "status", "stop"] });
  assert.deepEqual(table.complete(c, "sta"), { line: "sta", options: ["start", "status"] });
  assert.deepEqual(table.complete(c, "zz"), { line: "zz", options: [] });
  assert.equal(table.complete(c, "").options.length, 5);
});

test("complete: arguments come from the command, quoted when they hold spaces", () => {
  const c = ctx();
  assert.deepEqual(table.complete(c, "go al"), { line: "go alp", options: ["alpha", "alps"] });
  assert.deepEqual(table.complete(c, "go alph"), { line: "go alpha ", options: [] });
  assert.deepEqual(table.complete(c, "go my"), { line: 'go "my place" ', options: [] });
  assert.deepEqual(table.complete(c, "go "), { line: "go ", options: ["alpha", "alps", "beta", "my place"] });
  assert.deepEqual(table.complete(c, "go alpha x"), { line: "go alpha x", options: [] });
  assert.deepEqual(table.complete(c, "start "), { line: "start ", options: [] });
});

test("the table refuses bad or double names", () => {
  assert.throws(() => new CommandTable([{ name: "Bad", usage: "", help: "", run: () => "" }]), /Bad command name/);
  const d = { name: "a", usage: "", help: "", run: () => "" };
  assert.throws(() => new CommandTable([d, d]), /Double/);
});

test("history walks back and forth without repeats", () => {
  const h = new CommandHistory(3);
  assert.equal(h.older(), undefined);
  h.add("a");
  h.add("a");
  h.add("b");
  h.add("  ");
  assert.equal(h.older(), "b");
  assert.equal(h.older(), "a");
  assert.equal(h.older(), "a");
  assert.equal(h.newer(), "b");
  assert.equal(h.newer(), "");
  h.add("c");
  h.add("d");
  h.add("e");
  assert.equal(h.older(), "e");
  assert.equal(h.older(), "d");
  assert.equal(h.older(), "c");
  assert.equal(h.older(), "c"); // "b" fell out (limit 3)
});
