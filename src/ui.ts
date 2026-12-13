import { MAX_TICK_INTERVAL, Session, Ticker, TICK_UNIT_MS } from "./core/index.ts";
import type { ClassifyConfig } from "./core/index.ts";
import { ConfigPanel } from "./ui/configpanel.ts";
import { placePanels } from "./ui/geometry.ts";
import { ItemPanel, PANEL_WIDTH } from "./ui/itempanel.ts";
import { fitWorkspace } from "./ui/panel.ts";

// The controller bar (old "Classify-Controller"), the configuration window and one window per
// algorithm. One shared ticker drives all windows.

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Element #${id} is missing in page.html`);
  return el as T;
};

const workspace = $("workspace");
const message = $("message");
const bRun = $<HTMLButtonElement>("bRun");
const bStep = $<HTMLButtonElement>("bStep");
const cTick = $<HTMLInputElement>("cTick");
const iInterval = $<HTMLInputElement>("iInterval");

const config = new ConfigPanel(workspace, $<HTMLTemplateElement>("tplConfig"));
config.panel.moveTo(0, 0);

let session: Session | null = null;
let panels: ItemPanel[] = [];
const ticker = new Ticker();
let wasRunning = false;

const say = (text: string): void => {
  message.textContent = text;
};

function updateControls(): void {
  const loaded = session !== null;
  const running = session?.running ?? false;
  const tickMode = session?.tickEnabled ?? true;
  for (const id of ["bShow", "bClose", "bInit", "bClearLog"]) $<HTMLButtonElement>(id).disabled = !loaded;
  bRun.disabled = !loaded || !tickMode;
  bRun.textContent = running ? "Stop" : "Run";
  bStep.disabled = !loaded || running;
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

config.onLoaded = (c, hadWarnings) => {
  buildWindows(c);
  // the windows start with fresh data, so Run can be pressed right away
  say(`Configuration ${c.description || c.name || "(unnamed)"} loaded with ${c.items.length} sort environments...`);
  if (!hadWarnings) config.panel.hide();
  updateControls();
};

$("bConfig").addEventListener("click", () => {
  config.panel.show();
});
$("bShow").addEventListener("click", () => panels.forEach((p) => p.panel.show()));
$("bClose").addEventListener("click", () => panels.forEach((p) => p.panel.hide()));
$("bInit").addEventListener("click", () => {
  if (!session) return;
  session.init();
  ticker.reset();
  say("Initialized with new data. Press Run or Step...");
  updateControls();
});
bRun.addEventListener("click", () => {
  if (!session) return;
  if (session.running) {
    session.stop();
    say("Stopped.");
  } else if (session.allFinished) {
    say("All sorts are finished. Press Init to start again.");
  } else if (session.start()) {
    ticker.reset();
    say("Running...");
  }
  updateControls();
});
bStep.addEventListener("click", () => {
  if (!session) return;
  if (session.allFinished) {
    say("All sorts are finished. Press Init to start again.");
    return;
  }
  session.tick();
  if (session.allFinished) say("All sorts are finished.");
  updateControls();
});
$("bClearLog").addEventListener("click", () => session?.clearLog());
cTick.addEventListener("change", () => {
  if (!session) return;
  session.setTickEnabled(cTick.checked);
  say(cTick.checked ? "Tick generator on. Press Run." : "Step by step. Press Step.");
  updateControls();
});
iInterval.addEventListener("input", () => {
  if (!session) return;
  const v = Number(iInterval.value);
  if (!Number.isInteger(v) || v < 1 || v > MAX_TICK_INTERVAL) return; // wait until the number is valid
  session.setInterval(v);
  $("sMs").textContent = String(v * TICK_UNIT_MS);
});
iInterval.addEventListener("change", updateControls);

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

say("Welcome to Classify... Open the config and load a sample...");
updateControls();
requestAnimationFrame(frame);
