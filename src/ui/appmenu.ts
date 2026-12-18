// The application menu of the Mac app (installed artifact). Every item runs a console command, so the
// menu, the buttons and the console do the same thing. Accelerators need Cmd or Ctrl in them.

import type { MenuItem } from "./capabilities.ts";

export type MenuActions = {
  /** Runs a console command line, e.g. "step". */
  command(line: string): void;
  toggleRun(): void;
  toggleConsole(): void;
};

export function buildMenu(a: MenuActions, sampleIds: string[]): MenuItem[] {
  const cmd = (line: string) => () => a.command(line);
  return [
    {
      label: "Classify",
      submenu: [
        { label: "Config", accelerator: "CmdOrCtrl+E", click: cmd("config") },
        { label: "Editor", accelerator: "CmdOrCtrl+Shift+E", click: cmd("editor") },
        { label: "Load", accelerator: "CmdOrCtrl+Return", click: cmd("load") },
        { label: "Save Configuration...", accelerator: "CmdOrCtrl+Shift+S", click: cmd("saveconfig") },
        { label: "Samples", submenu: sampleIds.map((id, i) => ({ label: `Sample ${id}`, ...(i < 9 ? { accelerator: `CmdOrCtrl+${i + 1}` } : {}), click: cmd(`sample ${id}`) })) },
        { type: "separator" },
        { label: "Save Log...", accelerator: "CmdOrCtrl+S", click: cmd("savelog") },
        { label: "Console", accelerator: "CmdOrCtrl+K", click: () => a.toggleConsole() },
      ],
    },
    {
      label: "Run",
      submenu: [
        { label: "Run / Stop", accelerator: "CmdOrCtrl+R", click: () => a.toggleRun() },
        { label: "Step", accelerator: "CmdOrCtrl+T", click: cmd("step") },
        { label: "Back", accelerator: "CmdOrCtrl+Shift+T", click: cmd("back") },
        { label: "Init", accelerator: "CmdOrCtrl+I", click: cmd("init") },
        { label: "Clear Log", accelerator: "CmdOrCtrl+L", click: cmd("clearlog") },
      ],
    },
    {
      label: "Windows",
      submenu: [
        { label: "Compare", accelerator: "CmdOrCtrl+Shift+M", click: cmd("compare") },
        { label: "Show", accelerator: "CmdOrCtrl+Shift+O", click: cmd("show") },
        { label: "Close", accelerator: "CmdOrCtrl+Shift+X", click: cmd("close") },
        { type: "separator" },
        { label: "Paint Bars", accelerator: "CmdOrCtrl+B", click: cmd("mode bar") },
        { label: "Paint Points", accelerator: "CmdOrCtrl+Shift+P", click: cmd("mode point") },
      ],
    },
    { role: "editMenu" },
  ];
}
