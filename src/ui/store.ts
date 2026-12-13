// Where "Restore on start" keeps its state: the private db document of the viewer when the db
// and user capabilities are there, and always also localStorage (which may be blocked, too).

import { parseState } from "../core/index.ts";
import type { SavedState } from "../core/index.ts";
import { useCapability, withTimeout } from "./capabilities.ts";
import type { DbCap, DocRef, UserCap } from "./capabilities.ts";

const LOCAL_KEY = "classify.state";
const LOAD_TIMEOUT_MS = 10_000;

export type Store = {
  /** "db" when the private document is used, "local" when only localStorage is. */
  kind: "db" | "local";
  /** The saved state, or null when there is none or it is broken. Call once, before save(). */
  load(): Promise<SavedState | null>;
  save(json: string): Promise<void>;
};

function readLocal(): SavedState | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw === null ? null : parseState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocal(json: string): void {
  try {
    localStorage.setItem(LOCAL_KEY, json);
  } catch {
    // blocked or full: the db copy (if any) still counts
  }
}

export async function openStore(): Promise<Store> {
  let ref: DocRef | null = null;
  const user = await useCapability<UserCap>("user", 8000);
  if (user) {
    try {
      const id = await withTimeout(user.id(), 8000);
      const db = id ? await useCapability<DbCap>("db", 8000) : null;
      // data/users/<id>/state has 4 segments, so it is a document
      if (id && db) ref = db.doc(`data/users/${id}/state`);
    } catch {
      ref = null;
    }
  }
  // Nothing is written to the db before its read has answered: a failed read is no proof of "empty".
  let dbReadOk = false;
  return {
    kind: ref ? "db" : "local",
    async load() {
      if (ref) {
        try {
          const snap = await withTimeout(ref.get(), LOAD_TIMEOUT_MS);
          dbReadOk = true;
          if (snap.exists) {
            const s = parseState(snap.data());
            if (s) return s;
          }
        } catch {
          dbReadOk = false;
        }
      }
      return readLocal();
    },
    async save(json) {
      writeLocal(json);
      if (ref && dbReadOk) await ref.set(JSON.parse(json) as Record<string, unknown>);
    },
  };
}
