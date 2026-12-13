import { getAlgorithm } from "./algorithms.ts";
import { MAX_TICK_INTERVAL, TICK_UNIT_MS } from "./config.ts";
import type { ClassifyConfig } from "./config.ts";
import { ElementGenerator } from "./generator.ts";
import type { Scenario } from "./generator.ts";
import type { Random } from "./random.ts";
import { SortRun } from "./run.ts";
import type { AlgorithmInfo, Step } from "./types.ts";

export type LogEntry = { time: number; text: string };

export type SessionOptions = {
  random?: Random;
  /** Clock in milliseconds since 1970, replaceable for tests. */
  now?: () => number;
  /** A log line "Steps so far" after this many steps. */
  progressEvery?: number;
};

/** One window of the old application: one algorithm on its own copy of the start data. */
export class SortItem {
  readonly index: number;
  readonly algorithm: AlgorithmInfo;
  readonly scenario: Scenario;
  readonly title: string;
  run: SortRun;
  /** Oldest entry first. */
  log: LogEntry[] = [];
  lastStep: Step | undefined;
  /** Counts up whenever the data or the counters change, so a display knows when to redraw. */
  revision = 0;
  startedAt: number | null = null;
  finishedAt: number | null = null;

  constructor(index: number, algorithm: AlgorithmInfo, scenario: Scenario, title: string, data: number[]) {
    this.index = index;
    this.algorithm = algorithm;
    this.scenario = scenario;
    this.title = title;
    this.run = new SortRun(algorithm, data);
  }

  get finished(): boolean {
    return this.run.finished;
  }
}

/**
 * The old "ClassifyManager": owns the windows' data, creates the start data, and advances all
 * items together, one step per tick.
 */
export class Session {
  readonly config: ClassifyConfig;
  readonly items: SortItem[];
  /** Counts up when running, mode or interval change. */
  revision = 0;
  private readonly generator: ElementGenerator;
  private readonly now: () => number;
  private readonly progressEvery: number;
  private running_ = false;
  private tickEnabled_: boolean;
  private interval_: number;

  constructor(config: ClassifyConfig, options: SessionOptions = {}) {
    this.config = config;
    this.now = options.now ?? Date.now;
    this.progressEvery = options.progressEvery ?? 100;
    this.generator = new ElementGenerator(config.count, config.maxValue, options.random ?? Math.random);
    this.tickEnabled_ = config.tickGenerator.enabled;
    this.interval_ = config.tickGenerator.interval;
    this.generator.newCommonData();
    const seen = new Map<string, number>();
    const total = new Map<string, number>();
    for (const it of config.items) total.set(it.algorithm, (total.get(it.algorithm) ?? 0) + 1);
    this.items = config.items.map((it, index) => {
      const algorithm = getAlgorithm(it.algorithm);
      const n = (seen.get(it.algorithm) ?? 0) + 1;
      seen.set(it.algorithm, n);
      const title = (total.get(it.algorithm) ?? 0) > 1 ? `${algorithm.title} #${n}` : algorithm.title;
      return new SortItem(index, algorithm, it.scenario, title, this.generator.fill(it.scenario));
    });
    for (const item of this.items) {
      if (item.finished) {
        this.logStart(item);
        this.logEnd(item);
      }
    }
  }

  get running(): boolean {
    return this.running_;
  }

  /** true: the tick generator drives the run, false: step by step */
  get tickEnabled(): boolean {
    return this.tickEnabled_;
  }

  /** In units of 10 ms. */
  get interval(): number {
    return this.interval_;
  }

  get tickMs(): number {
    return this.interval_ * TICK_UNIT_MS;
  }

  get allFinished(): boolean {
    return this.items.every((i) => i.finished);
  }

  setTickEnabled(enabled: boolean): void {
    this.tickEnabled_ = enabled;
    if (!enabled) this.running_ = false;
    this.revision++;
  }

  setInterval(interval: number): void {
    if (!Number.isInteger(interval) || interval < 1 || interval > MAX_TICK_INTERVAL) {
      throw new RangeError(`Interval must be a whole number from 1 to ${MAX_TICK_INTERVAL}, got ${interval}`);
    }
    this.interval_ = interval;
    this.revision++;
  }

  /** Stops, creates new common data and gives every item fresh start data. Logs are kept. */
  init(): void {
    this.running_ = false;
    this.generator.newCommonData();
    for (const item of this.items) {
      item.run = new SortRun(item.algorithm, this.generator.fill(item.scenario));
      item.lastStep = undefined;
      item.startedAt = null;
      item.finishedAt = null;
      item.revision++;
      if (item.finished) {
        this.logStart(item);
        this.logEnd(item);
      }
    }
    this.revision++;
  }

  /** Starts the tick generator. Returns false when it cannot run (step by step, or all done). */
  start(): boolean {
    if (!this.tickEnabled_ || this.allFinished) return false;
    this.running_ = true;
    this.revision++;
    return true;
  }

  stop(): void {
    if (this.running_) {
      this.running_ = false;
      this.revision++;
    }
  }

  /** Returns whether it is running afterwards. */
  toggleRun(): boolean {
    if (this.running_) this.stop();
    else this.start();
    return this.running_;
  }

  /** One step for every item that is not finished. Returns how many items advanced. */
  tick(): number {
    let advanced = 0;
    for (const item of this.items) {
      if (item.finished) continue;
      if (item.startedAt === null) this.logStart(item);
      item.lastStep = item.run.next();
      item.revision++;
      advanced++;
      const steps = item.run.counts.steps;
      if (this.progressEvery > 0 && steps % this.progressEvery === 0) this.log(item, `Steps so far: ${steps}...`);
      if (item.finished) this.logEnd(item);
    }
    if (this.running_ && this.allFinished) {
      this.running_ = false;
      this.revision++;
    }
    return advanced;
  }

  clearLog(): void {
    for (const item of this.items) {
      item.log = [];
      item.revision++;
    }
  }

  private log(item: SortItem, text: string): void {
    item.log.push({ time: this.now(), text });
    item.revision++;
  }

  private logStart(item: SortItem): void {
    item.startedAt = this.now();
    this.log(item, `Start sort of ${item.run.elements.length} elements`);
  }

  private logEnd(item: SortItem): void {
    item.finishedAt = this.now();
    const c = item.run.counts;
    const seconds = ((item.finishedAt - (item.startedAt ?? item.finishedAt)) / 1000).toFixed(1);
    this.log(item, `Time used ${seconds} seconds`);
    this.log(item, `Sort in ${c.steps} steps (${c.comparisons} comparisons, ${c.swaps} swaps, ${c.writes} writes)`);
    this.log(item, `End sort of ${item.run.elements.length} elements`);
  }
}
