/**
 * Turns elapsed time into a number of ticks. One shared ticker drives all windows, so they all
 * advance by the same number of steps per frame.
 */
export class Ticker {
  private acc = 0;
  /** Longer pauses (hidden tab, slow frame) are not caught up, the backlog is dropped. */
  private readonly maxElapsed: number;

  constructor(maxElapsed = 250) {
    this.maxElapsed = maxElapsed;
  }

  /** Ticks that are due after `elapsedMs`, for a tick every `intervalMs`. */
  due(elapsedMs: number, intervalMs: number): number {
    if (!(intervalMs > 0)) throw new RangeError(`intervalMs must be positive, got ${intervalMs}`);
    this.acc += Math.min(Math.max(elapsedMs, 0), this.maxElapsed);
    const n = Math.floor(this.acc / intervalMs);
    this.acc -= n * intervalMs;
    return n;
  }

  reset(): void {
    this.acc = 0;
  }
}
