// Pure layout math for the windows, kept apart from the DOM so it can be tested.

export type ChartArea = { x: number; y: number; w: number; h: number };

/** The drawing area inside a canvas of the given size (room for axis and tick indicator). */
export function chartArea(width: number, height: number): ChartArea {
  const left = 10;
  const right = 10;
  const top = 26;
  const bottom = 10;
  return { x: left, y: top, w: Math.max(1, width - left - right), h: Math.max(1, height - top - bottom) };
}

/** Left edge and width of the slot of element `index`. Slots fill the area without gaps. */
export function slot(index: number, count: number, area: ChartArea): { x: number; w: number } {
  const w = area.w / count;
  return { x: area.x + index * w, w };
}

/** Height of a bar in pixels. Every value is at least one pixel high so it stays visible. */
export function barHeight(value: number, maxValue: number, area: ChartArea): number {
  if (maxValue <= 0) return 1;
  return Math.max(1, (Math.min(value, maxValue) / maxValue) * area.h);
}

/** Number of windows per row for a workspace of the given width. */
export function columnsFor(workspaceWidth: number, panelWidth: number, gap: number): number {
  return Math.max(1, Math.floor((workspaceWidth + gap) / (panelWidth + gap)));
}

/** Start positions of `count` windows, left to right, then down. */
export function placePanels(
  count: number,
  workspaceWidth: number,
  panelWidth: number,
  panelHeight: number,
  gap: number,
): { x: number; y: number }[] {
  const cols = columnsFor(workspaceWidth, panelWidth, gap);
  const result: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    result.push({ x: (i % cols) * (panelWidth + gap), y: Math.floor(i / cols) * (panelHeight + gap) });
  }
  return result;
}
