// The text file for "Save Log": all windows with their counters and log lines, oldest line first.

import type { Session } from "./session.ts";

const pad2 = (n: number): string => String(n).padStart(2, "0");

export function formatClock(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function logText(session: Session, heading: string, now: number): string {
  const d = new Date(now);
  const stamp = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${formatClock(now)}`;
  const lines: string[] = [`Classify log - ${heading}`, `Saved ${stamp}`, ""];
  for (const item of session.items) {
    const c = item.run.counts;
    lines.push(`== ${item.title} (${item.scenario}) ==`);
    lines.push(
      `${item.finished ? "sorted" : "not finished"}, steps ${item.run.position}, compares ${c.comparisons}, swaps ${c.swaps}, writes ${c.writes}`,
    );
    if (item.log.length === 0) lines.push("(no log entries)");
    for (const e of item.log) lines.push(`${formatClock(e.time)}  ${e.text}`);
    lines.push("");
  }
  return lines.join("\n");
}

/** A file name like Classify-log-20261213-161503.txt (letters, digits and - only). */
export function logFileName(now: number): string {
  const d = new Date(now);
  return `Classify-log-${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}.txt`;
}
