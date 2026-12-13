import { COMMANDS, CommandHistory } from "../core/index.ts";
import type { AppActions } from "../core/index.ts";

const MAX_LINES = 300;

/** The console docked at the bottom of the page: output lines, one input line, history, Tab completion. */
export class ConsolePanel {
  private readonly root: HTMLElement;
  private readonly out: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly history = new CommandHistory();
  private readonly typed: HTMLElement;
  private readonly sug: HTMLElement;
  private readonly actions: () => AppActions;
  /** The proposal shown in grey behind the typed text ("" for none). Right arrow accepts it. */
  private proposal = "";

  constructor(root: HTMLElement, actions: () => AppActions, onRun: (line: string, ok: boolean, text: string) => void) {
    this.root = root;
    const out = root.querySelector<HTMLElement>(".con-out");
    const input = root.querySelector<HTMLInputElement>(".con-in");
    if (!out || !input) throw new Error("The console markup is missing in page.html");
    this.out = out;
    this.input = input;
    this.actions = actions;
    const typed = root.querySelector<HTMLElement>(".con-typed");
    const sug = root.querySelector<HTMLElement>(".con-sug");
    if (!typed || !sug) throw new Error("The console proposal markup is missing in page.html");
    this.typed = typed;
    this.sug = sug;
    input.addEventListener("input", () => this.updateProposal());
    root.querySelector<HTMLElement>(".con-x")?.addEventListener("click", () => this.hide());
    root.addEventListener("click", (e) => {
      if (window.getSelection()?.toString()) return; // do not steal the focus while text is selected
      if ((e.target as HTMLElement).closest("button")) return;
      this.input.focus();
    });

    // Keys are handled on the input line only, so nothing else on the page is intercepted.
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const line = input.value;
        input.value = "";
        this.updateProposal();
        if (!line.trim()) return;
        this.history.add(line);
        this.print(`> ${line}`, "cmd");
        const r = COMMANDS.execute(actions(), line);
        if (r.text) this.print(r.text, r.ok ? "ok" : "err");
        onRun(line, r.ok, r.text);
      } else if (e.key === "Tab") {
        e.preventDefault();
        const c = COMMANDS.complete(actions(), input.value);
        input.value = c.line;
        if (c.options.length > 0) this.print(c.options.join("   "), "hint");
        this.updateProposal();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const l = this.history.older();
        if (l !== undefined) input.value = l;
        this.updateProposal();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        input.value = this.history.newer();
        this.updateProposal();
      } else if (e.key === "ArrowRight" && this.proposal && input.selectionStart === input.value.length) {
        e.preventDefault();
        input.value += this.proposal;
        this.updateProposal();
      } else if (e.key === "Escape") {
        this.hide();
      }
    });
  }

  /** Works out what could follow the typed text and shows it in grey. */
  private updateProposal(): void {
    const value = this.input.value;
    let p = "";
    if (value.trim()) {
      const c = COMMANDS.complete(this.actions(), value);
      if (c.options.length === 0) {
        if (c.line.length > value.length && c.line.toLowerCase().startsWith(value.toLowerCase())) p = c.line.slice(value.length);
      } else {
        // several candidates: propose the first one that is a plain word
        const partial = /\s$/.test(value) ? "" : (value.split(/\s+/).pop() ?? "");
        const first = c.options.find((o) => !/\s/.test(o));
        if (first) p = first.slice(partial.length);
      }
    }
    this.proposal = p;
    this.typed.textContent = value;
    this.sug.textContent = p;
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  show(): void {
    this.root.hidden = false;
    document.body.classList.add("has-console");
    this.input.focus();
  }

  hide(): void {
    this.root.hidden = true;
    document.body.classList.remove("has-console");
  }

  toggle(): void {
    if (this.visible) this.hide();
    else this.show();
  }

  print(text: string, kind: "cmd" | "ok" | "err" | "hint" | "info" = "info"): void {
    for (const line of text.split("\n")) {
      const d = document.createElement("div");
      d.className = `con-line ${kind}`;
      d.textContent = line;
      this.out.append(d);
    }
    while (this.out.childElementCount > MAX_LINES) this.out.firstElementChild?.remove();
    this.out.scrollTop = this.out.scrollHeight;
  }
}
