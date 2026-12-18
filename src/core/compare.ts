// The data of the comparison view: one row per window, side by side.

import type { Session } from "./session.ts";

export type CompareRow = {
  title: string;
  scenario: string;
  state: "ready" | "running" | "paused" | "finished";
  steps: number;
  comparisons: number;
  swaps: number;
  writes: number;
  /** Seconds from start to end, or null while not finished. */
  seconds: number | null;
  /** 1 = fewest steps among the finished windows (equal steps share a rank), null while not finished. */
  rank: number | null;
  /** steps / the largest step count of all windows, 0 to 1, for the bar. */
  share: number;
};

export function compareRows(session: Session): CompareRow[] {
  const items = session.items;
  const maxSteps = Math.max(1, ...items.map((i) => i.run.counts.steps));
  const finishedSteps = items.filter((i) => i.finished).map((i) => i.run.counts.steps);
  return items.map((item) => {
    const c = item.run.counts;
    const finished = item.finished;
    const state = finished ? "finished" : c.steps === 0 ? "ready" : session.running ? "running" : "paused";
    // "1 + number of finished windows that needed fewer steps" is the usual way to rank with ties
    const rank = finished ? 1 + finishedSteps.filter((s) => s < c.steps).length : null;
    const seconds = finished && item.startedAt !== null && item.finishedAt !== null ? (item.finishedAt - item.startedAt) / 1000 : null;
    return {
      title: item.title,
      scenario: item.scenario,
      state,
      steps: c.steps,
      comparisons: c.comparisons,
      swaps: c.swaps,
      writes: c.writes,
      seconds,
      rank,
      share: c.steps / maxSteps,
    };
  });
}
