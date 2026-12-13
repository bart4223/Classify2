import {
  COMMANDS,
  logFileName,
  logText,
  MAX_TICK_INTERVAL,
  OFF_STATE,
  SaveGate,
  Session,
  STATE_VERSION,
  Ticker,
  TICK_UNIT_MS,
} from "./core/index.ts";
import type { AppActions, ClassifyConfig, SavedState } from "./core/index.ts";
import { SAMPLES } from "./samples.ts";
import { drawIcon } from "./ui/appicon.ts";
import { buildMenu } from "./ui/appmenu.ts";
import { useCapability } from "./ui/capabilities.ts";
import type { DesktopCap, DownloadsCap } from "./ui/capabilities.ts";
import { ConfigPanel } from "./ui/configpanel.ts";
import { ConsolePanel } from "./ui/consolepanel.ts";
import { placePanels } from "./ui/geometry.ts";
import { ItemPanel, PANEL_WIDTH } from "./ui/itempanel.ts";
import { fitWorkspace } from "./ui/panel.ts";
import { openStore } from "./ui/store.ts";
import type { Store } from "./ui/store.ts";

// The controller bar (old "Classify-Controller"), the configuration window and one window per
// algorithm. One shared ticker drives all windows. The buttons, the console and the application
// menu all end up in the same few functions below.

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Element #${id} is missing in page.html`);
  return el as T;
};

const workspace = $("workspace");
const message = $("message");
const bRun = $<HTMLButtonElement>("bRun");
const bStep = $<HTMLButtonElement>("bStep");
const bSaveLog = $<HTMLButtonElement>("bSaveLog");
const cTick = $<HTMLInputElement>("cTick");
const cRestore = $<HTMLInputElement>("cRestore");
const cModern = $<HTMLInputElement>("cModern");
const iInterval = $<HTMLInputElement>("iInterval");

const config = new ConfigPanel(workspace, $<HTMLTemplateElement>("tplConfig"));
config.panel.moveTo(0, 0);

let session: Session | null = null;
let panels: ItemPanel[] = [];
const ticker = new Ticker();
let wasRunning = false;
let downloads: DownloadsCap | null = null;
let store: Store | null = null;

const say = (text: string): void => {
  message.textContent = text.split("\n")[0];
};

// ---- saving what "Restore on start" needs ------------------------------------------------------

let gate: SaveGate | null = null;
let saveTimer = 0;

function currentState(): SavedState {
  return {
    version: STATE_VERSION,
    restore: cRestore.checked,
    xml: config.loadedXml,
    tickEnabled: session?.tickEnabled ?? OFF_STATE.tickEnabled,
    interval: session?.interval ?? OFF_STATE.interval,
    modern: cModern.checked,
  };
}

function flushSave(): void {
  window.clearTimeout(saveTimer);
  void gate?.request(currentState());
}

/** Saving waits for a short pause, so typing in the interval field does not write every key. */
function scheduleSave(): void {
  if (!gate) return;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushSave, 800);
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushSave();
});
window.addEventListener("pagehide", flushSave);

// ---- the actions --------------------------------------------------------------------------------

function updateControls(): void {
  const loaded = session !== null;
  const running = session?.running ?? false;
  const tickMode = session?.tickEnabled ?? true;
  for (const id of ["bShow", "bClose", "bInit", "bClearLog"]) $<HTMLButtonElement>(id).disabled = !loaded;
  bRun.disabled = !loaded || !tickMode;
  bRun.textContent = running ? "Stop" : "Run";
  bStep.disabled = !loaded || running;
  bSaveLog.disabled = !loaded || downloads === null;
  bSaveLog.title = downloads === null ? "Saving files is not available in this view" : "Save the logs of all windows as a text file";
  cTick.disabled = !loaded;
  iInterval.disabled = !loaded;
  if (session) {
    cTick.checked = session.tickEnabled;
    iInterval.value = String(session.interval);
    $("sMs").textContent = String(session.tickMs);
  }
}

function buildWindows(c: ClassifyConfig): void {
  for (const p of panels) p.panel.destroy();
  session = new Session(c);
  panels = session.items.map((item) => new ItemPanel(workspace, item, c.maxValue));
  const width = workspace.clientWidth || window.innerWidth - 32;
  const positions = placePanels(panels.length, width, PANEL_WIDTH, 430, 12);
  panels.forEach((p, i) => p.panel.moveTo(positions[i].x, positions[i].y));
  fitWorkspace(workspace);
  ticker.reset();
  wasRunning = false;
}

const loadedMessage = (c: ClassifyConfig): string =>
  `Configuration ${c.description || c.name || "(unnamed)"} loaded with ${c.items.length} sort environments...`;

function need(): Session {
  if (!session) throw new Error("Nothing loaded yet. Try: sample 1");
  return session;
}

function doRun(): string {
  const s = need();
  if (s.running) {
    s.stop();
    return "Stopped.";
  }
  if (!s.tickEnabled) throw new Error("The tick generator is off. Use Step, or: tick on");
  if (s.allFinished) return "All sorts are finished. Press Init to start again.";
  s.start();
  ticker.reset();
  return "Running...";
}

function doStop(): string {
  const s = need();
  if (!s.running) return "Not running.";
  s.stop();
  return "Stopped.";
}

function doStep(count: number): string {
  const s = need();
  if (s.running) throw new Error("It is running. Stop it first.");
  if (s.allFinished) return "All sorts are finished. Press Init to start again.";
  let done = 0;
  while (done < count && !s.allFinished) {
    s.tick();
    done++;
  }
  if (s.allFinished) return "All sorts are finished.";
  return done === 1 ? "One step." : `${done} steps.`;
}

function doInit(): string {
  const s = need();
  s.init();
  ticker.reset();
  return "Initialized with new data. Press Run or Step...";
}

function doTick(on: boolean): string {
  need().setTickEnabled(on);
  scheduleSave();
  return on ? "Tick generator on. Press Run." : "Step by step. Press Step.";
}

function doInterval(n: number): string {
  need().setInterval(n);
  scheduleSave();
  return `Interval ${n} x ${TICK_UNIT_MS} ms = ${n * TICK_UNIT_MS} ms.`;
}

function doRestore(on: boolean): string {
  cRestore.checked = on;
  scheduleSave();
  return on
    ? "The configuration and settings are restored when the app starts."
    : "Nothing is restored when the app starts. What was saved is cleared.";
}

function doLook(modern: boolean): string {
  cModern.checked = modern;
  document.body.classList.toggle("modern", modern);
  // the windows may have moved their lowest edge a little (other padding)
  fitWorkspace(workspace);
  scheduleSave();
  return modern ? "Modern look." : "Classic look.";
}

function doSaveLog(): string {
  const s = need();
  if (!downloads) throw new Error("Saving files is not available in this view.");
  const now = Date.now();
  const name = logFileName(now);
  const text = logText(s, s.config.description || s.config.name || "(unnamed)", now);
  downloads.save({ filename: name, data: text }).then(
    () => report(`Log saved as ${name}.`, true),
    (e: unknown) => {
      const code = (e as { code?: string } | null)?.code;
      report(code === "declined" ? "Saving cancelled." : `Could not save the log: ${(e as Error | null)?.message ?? String(e)}`, code === "declined");
    },
  );
  return `Asking where to save ${name}...`;
}

function doStatus(): string {
  const parts: string[] = [];
  if (!session) {
    parts.push("Nothing loaded.");
  } else {
    const s = session;
    const done = s.items.filter((i) => i.finished).length;
    parts.push(`${s.config.description || s.config.name || "(unnamed)"}: ${s.items.length} windows, ${done} finished`);
    parts.push(s.running ? "running" : "not running");
    parts.push(s.tickEnabled ? `tick generator on, ${s.interval} x ${TICK_UNIT_MS} ms` : "step by step");
  }
  parts.push(`look: ${cModern.checked ? "modern" : "classic"}`);
  parts.push(`restore on start: ${cRestore.checked ? "on" : "off"} (${store ? (store.kind === "db" ? "saved in your account" : "saved in this browser") : "storage not ready"})`);
  return parts.join("\n");
}

const actions: AppActions = {
  sampleIds: () => SAMPLES.map((s) => s.id),
  loadSample(id) {
    const key = /^\d$/.test(id) ? `0${id}` : id;
    if (!config.submitSample(key)) throw new Error(`There is no sample "${id}". Samples: ${SAMPLES.map((s) => s.id).join(", ")}`);
    return actions.loadConfig();
  },
  loadConfig() {
    if (!config.loadCurrent()) {
      config.panel.show();
      throw new Error("The configuration has errors. See the log in the configuration window.");
    }
    return session ? loadedMessage(session.config) : "Loaded.";
  },
  showConfig: () => config.panel.show(),
  loaded: () => session !== null,
  windowTitles: () => (session ? session.items.map((i) => i.title) : []),
  run: doRun,
  stop: doStop,
  step: doStep,
  init: doInit,
  setInterval: doInterval,
  setTick: doTick,
  setMode(mode, window) {
    const targets = window === undefined ? panels : [panels[window - 1]];
    for (const p of targets) p.setMode(mode);
    return window === undefined ? `All windows paint ${mode}s.` : `Window ${window} paints ${mode}s.`;
  },
  clearLog() {
    need().clearLog();
    return "Logs cleared.";
  },
  showAll: () => panels.forEach((p) => p.panel.show()),
  closeAll: () => panels.forEach((p) => p.panel.hide()),
  setRestore: doRestore,
  setLook: doLook,
  saveLog: doSaveLog,
  status: doStatus,
};

// ---- the console ----------------------------------------------------------------------------------

const consolePanel = new ConsolePanel($("console"), () => actions, (_line, _ok, text) => {
  if (text) say(text);
  updateControls();
});

/** A message that comes later (a finished save): into the console and the message line. */
function report(text: string, plain = false): void {
  consolePanel.print(text, plain ? "info" : "ok");
  say(text);
}

/** Runs a console command from a button or a menu item and shows the answer in both places. */
function runCommand(line: string): void {
  const r = COMMANDS.execute(actions, line);
  if (consolePanel.visible) consolePanel.print(`> ${line}`, "cmd");
  if (r.text) {
    if (consolePanel.visible) consolePanel.print(r.text, r.ok ? "ok" : "err");
    say(r.text);
  }
  updateControls();
}

// ---- buttons ----------------------------------------------------------------------------------------

config.onLoaded = (c, hadWarnings) => {
  buildWindows(c);
  // the windows start with fresh data, so Run can be pressed right away
  say(loadedMessage(c));
  if (!hadWarnings) config.panel.hide();
  updateControls();
  scheduleSave();
};

$("bConfig").addEventListener("click", () => config.panel.show());
$("bShow").addEventListener("click", () => runCommand("show"));
$("bClose").addEventListener("click", () => runCommand("close"));
$("bInit").addEventListener("click", () => runCommand("init"));
bRun.addEventListener("click", () => runCommand("run"));
bStep.addEventListener("click", () => runCommand("step"));
$("bClearLog").addEventListener("click", () => runCommand("clearlog"));
bSaveLog.addEventListener("click", () => runCommand("savelog"));
$("bConsole").addEventListener("click", () => consolePanel.toggle());
cTick.addEventListener("change", () => runCommand(`tick ${cTick.checked ? "on" : "off"}`));
cModern.addEventListener("change", () => runCommand(`look ${cModern.checked ? "modern" : "classic"}`));
cRestore.addEventListener("change", () => runCommand(`restore ${cRestore.checked ? "on" : "off"}`));
iInterval.addEventListener("input", () => {
  if (!session) return;
  const v = Number(iInterval.value);
  if (!Number.isInteger(v) || v < 1 || v > MAX_TICK_INTERVAL) return; // wait until the number is valid
  session.setInterval(v);
  $("sMs").textContent = String(v * TICK_UNIT_MS);
  scheduleSave();
});
iInterval.addEventListener("change", updateControls);

// ---- the frame loop -----------------------------------------------------------------------------------

let last = performance.now();
function frame(now: number): void {
  const elapsed = now - last;
  last = now;
  if (session?.running) {
    const n = ticker.due(elapsed, session.tickMs);
    for (let i = 0; i < n && session.running; i++) session.tick();
  }
  if (session) {
    if (wasRunning && !session.running) {
      if (session.allFinished) say("All sorts are finished.");
      updateControls();
    }
    wasRunning = session.running;
    for (const p of panels) if (p.panel.visible) p.render(session);
  }
  requestAnimationFrame(frame);
}

// ---- things that come later: saved state, downloads, the Mac app -------------------------------------

async function restore(s: Store): Promise<void> {
  const saved = await s.load();
  cRestore.checked = saved?.restore ?? false;
  if (saved?.restore && saved.modern) doLook(true);
  // someone who already loaded something while we were waiting keeps what they did
  if (saved?.restore && saved.xml && config.loadedXml === "") {
    if (config.loadText(saved.xml)) {
      if (session) {
        session.setTickEnabled(saved.tickEnabled);
        session.setInterval(saved.interval);
      }
      say(`Restored: ${session ? loadedMessage(session.config) : "configuration"}`);
      updateControls();
    } else {
      say("The saved configuration could not be loaded. Open the config to look at it.");
      config.panel.show();
    }
  }
  gate = new SaveGate((json) => s.save(json), saved);
}

void (async () => {
  store = await openStore();
  await restore(store);
})().catch(() => {
  // no saved state is not an error; the app just starts empty
});

void useCapability<DownloadsCap>("downloads").then((d) => {
  downloads = d;
  updateControls();
});

void useCapability<DesktopCap>("desktop").then(async (desktop) => {
  if (!desktop) return;
  try {
    await desktop.app?.dock?.setIcon(drawIcon());
  } catch {
    // an icon is nice to have
  }
  try {
    await desktop.Menu?.setApplicationMenu(
      buildMenu(
        {
          command: runCommand,
          toggleRun: () => runCommand(session?.running ? "stop" : "run"),
          toggleConsole: () => consolePanel.toggle(),
        },
        SAMPLES.map((s) => s.id),
      ),
    );
  } catch {
    // outside the installed app there is no menu bar to fill
  }
});

say("Welcome to Classify... Open the config and load a sample...");
updateControls();
requestAnimationFrame(frame);
