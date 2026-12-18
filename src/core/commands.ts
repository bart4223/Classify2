// The commands of the console. The table is the only place that lists them: help, abbreviations and
// completion are derived from it. The application behind them is reached through AppActions.

import { CommandTable } from "./console.ts";
import { MAX_TICK_INTERVAL } from "./config.ts";

export type AppActions = {
  sampleIds(): string[];
  /** Puts a sample into the configuration window and loads it. */
  loadSample(id: string): string;
  /** Loads whatever the configuration window holds now. */
  loadConfig(): string;
  showConfig(): void;
  /** Opens the configuration editor (form) in the configuration window. */
  openEditor(): void;
  /** Saves the configuration text (or the editor) as a file. */
  saveConfig(): string;
  loaded(): boolean;
  /** Window titles, in order. */
  windowTitles(): string[];
  run(): string;
  stop(): string;
  step(count: number): string;
  back(count: number): string;
  init(): string;
  setInterval(n: number): string;
  setTick(on: boolean): string;
  /** window: 1-based number, or undefined for all windows. */
  setMode(mode: "bar" | "point", window: number | undefined): string;
  clearLog(): string;
  showCompare(): void;
  showAll(): void;
  closeAll(): void;
  setRestore(on: boolean): string;
  setLook(modern: boolean): string;
  saveLog(): string;
  status(): string;
};

const MAX_STEP_COUNT = 100_000;

function whole(text: string, name: string, min: number, max: number): number {
  if (!/^\d+$/.test(text)) throw new Error(`${name} must be a whole number from ${min} to ${max}.`);
  const n = Number(text);
  if (n < min || n > max) throw new Error(`${name} must be a whole number from ${min} to ${max}.`);
  return n;
}

function onOff(text: string): boolean {
  const t = text.toLowerCase();
  if (t === "on") return true;
  if (t === "off") return false;
  throw new Error('Please say "on" or "off".');
}

function needLoaded(a: AppActions): void {
  if (!a.loaded()) throw new Error("Nothing loaded yet. Try: sample 1");
}

export const COMMANDS: CommandTable<AppActions> = new CommandTable<AppActions>([
  {
    name: "help",
    usage: "[command]",
    help: "List the commands, or describe one.",
    max: 1,
    complete: (): string[] => COMMANDS.names,
    run: (_a, args) => COMMANDS.helpText(args[0]),
  },
  {
    name: "sample",
    usage: "<id>",
    help: "Load a built-in sample configuration.",
    min: 1,
    complete: (a, i) => (i === 0 ? a.sampleIds() : []),
    run: (a, args) => a.loadSample(args[0]),
  },
  { name: "load", usage: "", help: "Load the text in the configuration window.", run: (a) => a.loadConfig() },
  {
    name: "config",
    usage: "",
    help: "Show the configuration window.",
    run: (a) => {
      a.showConfig();
      return "Configuration window shown.";
    },
  },
  {
    name: "editor",
    usage: "",
    help: "Open the configuration editor.",
    run: (a) => {
      a.openEditor();
      return "Configuration editor opened.";
    },
  },
  { name: "saveconfig", usage: "", help: "Save the configuration as a file (Name.xml.txt).", run: (a) => a.saveConfig() },
  { name: "run", usage: "", help: "Start the tick generator.", run: (a) => (needLoaded(a), a.run()) },
  { name: "stop", usage: "", help: "Stop the tick generator.", run: (a) => (needLoaded(a), a.stop()) },
  {
    name: "step",
    usage: "[count]",
    help: `Advance all windows by one step, or by count steps (up to ${MAX_STEP_COUNT}).`,
    max: 1,
    run: (a, args) => (needLoaded(a), a.step(args[0] === undefined ? 1 : whole(args[0], "Count", 1, MAX_STEP_COUNT))),
  },
  {
    name: "back",
    usage: "[count]",
    help: "Go back one step in all windows, or count steps. The steps are replayed again by step or run.",
    max: 1,
    run: (a, args) => (needLoaded(a), a.back(args[0] === undefined ? 1 : whole(args[0], "Count", 1, MAX_STEP_COUNT))),
  },
  { name: "init", usage: "", help: "Create new data and start over.", run: (a) => (needLoaded(a), a.init()) },
  {
    name: "interval",
    usage: "<n>",
    help: `Tick interval in units of 10 ms, 1 to ${MAX_TICK_INTERVAL}.`,
    min: 1,
    run: (a, args) => (needLoaded(a), a.setInterval(whole(args[0], "Interval", 1, MAX_TICK_INTERVAL))),
  },
  {
    name: "tick",
    usage: "on|off",
    help: "Tick generator on, or off for step by step.",
    min: 1,
    complete: (_a, i) => (i === 0 ? ["on", "off"] : []),
    run: (a, args) => (needLoaded(a), a.setTick(onOff(args[0]))),
  },
  {
    name: "mode",
    usage: "bar|point [window]",
    help: "Paint bars or points, in all windows or in window number n.",
    min: 1,
    max: 2,
    complete: (a, i) =>
      i === 0 ? ["bar", "point"] : i === 1 ? a.windowTitles().map((_t, k) => String(k + 1)) : [],
    run: (a, args) => {
      needLoaded(a);
      const m = args[0].toLowerCase();
      if (m !== "bar" && m !== "point") throw new Error('Mode must be "bar" or "point".');
      const count = a.windowTitles().length;
      const w = args[1] === undefined ? undefined : whole(args[1], "Window", 1, count);
      return a.setMode(m, w);
    },
  },
  { name: "windows", usage: "", help: "List the windows.", run: (a) => {
      needLoaded(a);
      return a.windowTitles().map((t, i) => `${i + 1}  ${t}`).join("\n");
    },
  },
  {
    name: "compare",
    usage: "",
    help: "Show all algorithms side by side with their counters.",
    run: (a) => {
      needLoaded(a);
      a.showCompare();
      return "Comparison shown.";
    },
  },
  { name: "status", usage: "", help: "Show state and counters.", run: (a) => a.status() },
  { name: "clearlog", usage: "", help: "Clear the logs of all windows.", run: (a) => (needLoaded(a), a.clearLog()) },
  {
    name: "show",
    usage: "",
    help: "Show all windows.",
    run: (a) => {
      needLoaded(a);
      a.showAll();
      return "Windows shown.";
    },
  },
  {
    name: "close",
    usage: "",
    help: "Hide all windows.",
    run: (a) => {
      needLoaded(a);
      a.closeAll();
      return "Windows closed.";
    },
  },
  {
    name: "restore",
    usage: "on|off",
    help: "Restore the configuration and settings when the app starts again.",
    min: 1,
    complete: (_a, i) => (i === 0 ? ["on", "off"] : []),
    run: (a, args) => a.setRestore(onOff(args[0])),
  },
  {
    name: "look",
    usage: "classic|modern",
    help: "Switch between the classic grey look and the modern look.",
    min: 1,
    complete: (_a, i) => (i === 0 ? ["classic", "modern"] : []),
    run: (a, args) => {
      const l = args[0].toLowerCase();
      if (l !== "classic" && l !== "modern") throw new Error('Look must be "classic" or "modern".');
      return a.setLook(l === "modern");
    },
  },
  { name: "savelog", usage: "", help: "Save the logs of all windows as a text file.", run: (a) => (needLoaded(a), a.saveLog()) },
]);
