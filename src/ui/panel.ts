// A movable window inside the workspace: title bar to drag, close button, raises on click.

export type PanelOptions = {
  width: number;
  title: string;
  subtitle?: string;
  onClose?: () => void;
};

let zCounter = 10;

/** Makes the workspace tall enough for the lowest visible window, so the page can scroll to it. */
export function fitWorkspace(workspace: HTMLElement): void {
  let bottom = 0;
  for (const child of Array.from(workspace.children)) {
    const el = child as HTMLElement;
    if (!el.classList.contains("panel") || el.style.display === "none") continue;
    bottom = Math.max(bottom, el.offsetTop + el.offsetHeight);
  }
  workspace.style.minHeight = `${bottom + 24}px`;
}

export class Panel {
  readonly el: HTMLDivElement;
  readonly body: HTMLDivElement;
  private readonly titleEl: HTMLSpanElement;
  private readonly subtitleEl: HTMLSpanElement;
  private readonly workspace: HTMLElement;

  constructor(workspace: HTMLElement, options: PanelOptions) {
    this.workspace = workspace;
    this.el = document.createElement("div");
    this.el.className = "panel";
    this.el.style.width = `${options.width}px`;

    const head = document.createElement("div");
    head.className = "ph";
    this.titleEl = document.createElement("span");
    this.titleEl.className = "pt";
    this.subtitleEl = document.createElement("span");
    this.subtitleEl.className = "ps";
    const close = document.createElement("button");
    close.className = "px";
    close.type = "button";
    close.title = "Close";
    close.textContent = "×";
    head.append(this.titleEl, this.subtitleEl, close);

    this.body = document.createElement("div");
    this.body.className = "pb";
    this.el.append(head, this.body);
    workspace.append(this.el);
    this.setTitle(options.title, options.subtitle ?? "");
    this.raise();

    close.addEventListener("click", () => {
      this.hide();
      options.onClose?.();
    });
    this.el.addEventListener("pointerdown", () => this.raise());
    this.enableDrag(head);
  }

  get visible(): boolean {
    return this.el.style.display !== "none";
  }

  setTitle(title: string, subtitle = ""): void {
    this.titleEl.textContent = title;
    this.subtitleEl.textContent = subtitle;
    this.subtitleEl.title = subtitle;
  }

  moveTo(x: number, y: number): void {
    this.el.style.left = `${Math.max(0, x)}px`;
    this.el.style.top = `${Math.max(0, y)}px`;
  }

  show(): void {
    this.el.style.display = "";
    this.raise();
    fitWorkspace(this.workspace);
  }

  hide(): void {
    this.el.style.display = "none";
    fitWorkspace(this.workspace);
  }

  raise(): void {
    this.el.style.zIndex = String(++zCounter);
  }

  destroy(): void {
    this.el.remove();
    fitWorkspace(this.workspace);
  }

  private enableDrag(handle: HTMLElement): void {
    let dx = 0;
    let dy = 0;
    let dragging = false;
    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
      dragging = true;
      dx = e.clientX - this.el.offsetLeft;
      dy = e.clientY - this.el.offsetTop;
      handle.setPointerCapture(e.pointerId);
      handle.classList.add("dragging");
      e.preventDefault();
    });
    handle.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const maxX = Math.max(0, this.workspace.clientWidth - 80);
      this.moveTo(Math.min(maxX, e.clientX - dx), e.clientY - dy);
    });
    const stop = (e: PointerEvent): void => {
      if (!dragging) return;
      dragging = false;
      handle.classList.remove("dragging");
      if (handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId);
      fitWorkspace(this.workspace);
    };
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  }
}
