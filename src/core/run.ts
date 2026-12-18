import type { AlgorithmInfo, Counts, Step } from "./types.ts";

export type SortRunOptions = {
  /** How many steps are kept for stepping back. Older ones are dropped. */
  historyLimit?: number;
};

const DEFAULT_HISTORY_LIMIT = 2_000_000;

/**
 * One algorithm sorting one array. Steps are produced on demand (slow sort can take very many),
 * remembered for stepping back, and replayed on the display copy of the data.
 */
export class SortRun {
  readonly algorithm: AlgorithmInfo;
  private readonly initial: number[];
  private readonly historyLimit: number;
  private elements_: number[] = [];
  private source: Generator<Step, void, void> | null = null;
  private done = false;
  private history: Step[] = [];
  private pos = 0;
  private counts_: Counts = { comparisons: 0, swaps: 0, writes: 0, steps: 0 };

  constructor(algorithm: AlgorithmInfo, input: readonly number[], options: SortRunOptions = {}) {
    this.algorithm = algorithm;
    this.initial = [...input];
    this.historyLimit = options.historyLimit ?? DEFAULT_HISTORY_LIMIT;
    this.reset();
  }

  /** Current state of the data as the display shows it. */
  get elements(): readonly number[] {
    return this.elements_;
  }

  get counts(): Readonly<Counts> {
    return this.counts_;
  }

  /** Number of steps applied so far (counted from the oldest kept step). */
  get position(): number {
    return this.pos;
  }

  get canGoBack(): boolean {
    return this.pos > 0;
  }

  /** True when the algorithm has no further step and the display is at the end. */
  get finished(): boolean {
    return this.peek() === undefined;
  }

  reset(): void {
    this.elements_ = [...this.initial];
    this.source = this.algorithm.run([...this.initial]);
    this.done = false;
    this.history = [];
    this.pos = 0;
    this.counts_ = { comparisons: 0, swaps: 0, writes: 0, steps: 0 };
  }

  /** The step that was applied last (what the display should highlight), or undefined at the start. */
  lastApplied(): Step | undefined {
    return this.pos > 0 ? this.history[this.pos - 1] : undefined;
  }

  /** The step that next() would apply, without applying it. */
  peek(): Step | undefined {
    if (this.pos < this.history.length) return this.history[this.pos];
    if (this.done || !this.source) return undefined;
    const r = this.source.next();
    if (r.done) {
      this.done = true;
      this.source = null;
      return undefined;
    }
    this.history.push(r.value);
    return r.value;
  }

  /** Applies the next step. Returns it, or undefined when the sort is finished. */
  next(): Step | undefined {
    const step = this.peek();
    if (!step) return undefined;
    this.apply(step);
    this.pos++;
    this.trimHistory();
    return step;
  }

  /** Undoes the last applied step. Returns it, or undefined when there is none. */
  back(): Step | undefined {
    if (this.pos === 0) return undefined;
    const step = this.history[this.pos - 1];
    this.unapply(step);
    this.pos--;
    return step;
  }

  private apply(step: Step): void {
    const e = this.elements_;
    switch (step.kind) {
      case "compare":
        this.counts_.comparisons++;
        break;
      case "swap": {
        const x = e[step.i];
        e[step.i] = e[step.j];
        e[step.j] = x;
        this.counts_.swaps++;
        break;
      }
      case "write":
        e[step.i] = step.value;
        this.counts_.writes++;
        break;
    }
    this.counts_.steps++;
  }

  private unapply(step: Step): void {
    const e = this.elements_;
    switch (step.kind) {
      case "compare":
        this.counts_.comparisons--;
        break;
      case "swap": {
        const x = e[step.i];
        e[step.i] = e[step.j];
        e[step.j] = x;
        this.counts_.swaps--;
        break;
      }
      case "write":
        e[step.i] = step.prev;
        this.counts_.writes--;
        break;
    }
    this.counts_.steps--;
  }

  private trimHistory(): void {
    if (this.history.length > this.historyLimit) {
      const drop = Math.floor(this.historyLimit / 2);
      this.history.splice(0, drop);
      this.pos -= drop;
    }
  }
}
