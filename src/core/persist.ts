// What the app remembers between visits ("Restore on start"), and the gate that writes it.

import { MAX_TICK_INTERVAL } from "./config.ts";

export const STATE_VERSION = 1;
/** A saved configuration larger than this is not kept. */
export const MAX_SAVED_XML = 100_000;

export type SavedState = {
  version: number;
  /** The "Restore on start" checkbox. When off, nothing else is kept. */
  restore: boolean;
  /** Text of the last loaded configuration. */
  xml: string;
  tickEnabled: boolean;
  interval: number;
  /** The modern look (checkbox "Modern look"). */
  modern: boolean;
};

export const OFF_STATE: SavedState = { version: STATE_VERSION, restore: false, xml: "", tickEnabled: true, interval: 5, modern: false };

/** Checks data from the store. Anything broken gives null; numbers out of range are clamped. */
export function parseState(raw: unknown): SavedState | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== STATE_VERSION) return null;
  if (typeof r.restore !== "boolean") return null;
  const xml = typeof r.xml === "string" && r.xml.length <= MAX_SAVED_XML ? r.xml : "";
  const tickEnabled = typeof r.tickEnabled === "boolean" ? r.tickEnabled : true;
  let interval = typeof r.interval === "number" && Number.isFinite(r.interval) ? Math.round(r.interval) : 5;
  interval = Math.min(MAX_TICK_INTERVAL, Math.max(1, interval));
  const modern = typeof r.modern === "boolean" ? r.modern : false;
  return { version: STATE_VERSION, restore: r.restore, xml, tickEnabled, interval, modern };
}

/** What gets stored: with "restore" off only the flag, so nothing of the work stays behind. */
export function stateToSave(s: SavedState): SavedState {
  if (!s.restore) return { ...OFF_STATE };
  return { ...s, version: STATE_VERSION, xml: s.xml.length <= MAX_SAVED_XML ? s.xml : "" };
}

/**
 * Writes only when the content changed and never two writes at once. A change that arrives while
 * a write is running is written right after it. The caller debounces (calls request() after a pause).
 */
export class SaveGate {
  private readonly write: (json: string) => Promise<void>;
  private lastWritten: string | null;
  private wanted: string | null = null;
  private busy = false;
  failures = 0;

  /** `known` is what the store already holds, so an unchanged start state is not written back. */
  constructor(write: (json: string) => Promise<void>, known: SavedState | null = null) {
    this.write = write;
    this.lastWritten = known ? JSON.stringify(stateToSave(known)) : null;
  }

  async request(state: SavedState): Promise<void> {
    const json = JSON.stringify(stateToSave(state));
    if (json === this.lastWritten && !this.busy) return;
    this.wanted = json;
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.wanted !== null && this.wanted !== this.lastWritten) {
        const next = this.wanted;
        this.wanted = null;
        try {
          await this.write(next);
          this.lastWritten = next;
        } catch {
          this.failures++;
          break;
        }
      }
    } finally {
      this.busy = false;
    }
  }
}
