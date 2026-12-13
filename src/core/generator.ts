import type { Random } from "./random.ts";

export const SCENARIOS = ["Scenario1", "Scenario2", "Scenario3", "Scenario4", "Scenario5"] as const;
export type Scenario = (typeof SCENARIOS)[number];

export const SCENARIO_DESCRIPTIONS: Record<Scenario, string> = {
  Scenario1: "reversed sorted values",
  Scenario2: "randomized values",
  Scenario3: "common randomized values",
  Scenario4: "consistently randomized values",
  Scenario5: "common consistently randomized values",
};

export function isScenario(name: string): name is Scenario {
  return (SCENARIOS as readonly string[]).includes(name);
}

export const MAX_COUNT = 1000;

/**
 * Creates the start data of a sort run.
 *
 * - "randomized": every value is random in 1..maxValue (duplicates are possible)
 * - "consistently randomized": the evenly spaced values 1..maxValue in random order
 * - "common": the data is created once per Init and handed out to every window, so all
 *   algorithms sort exactly the same elements
 * - "reversed": the evenly spaced values, largest first
 */
export class ElementGenerator {
  private count_: number;
  private maxValue_: number;
  private readonly random: Random;
  private commonRandom: number[] | null = null;
  private commonConsistent: number[] | null = null;

  constructor(count: number, maxValue: number, random: Random = Math.random) {
    this.count_ = ElementGenerator.checkCount(count);
    this.maxValue_ = ElementGenerator.checkMax(maxValue);
    this.random = random;
  }

  get count(): number {
    return this.count_;
  }

  get maxValue(): number {
    return this.maxValue_;
  }

  setCount(count: number): void {
    this.count_ = ElementGenerator.checkCount(count);
    this.newCommonData();
  }

  setMaxValue(maxValue: number): void {
    this.maxValue_ = ElementGenerator.checkMax(maxValue);
    this.newCommonData();
  }

  /** Throws the common data away, the next fill creates new data (the old "InitRandom"). */
  newCommonData(): void {
    this.commonRandom = null;
    this.commonConsistent = null;
  }

  fill(scenario: Scenario): number[] {
    switch (scenario) {
      case "Scenario1":
        return this.ascending().reverse();
      case "Scenario2":
        return this.randomValues();
      case "Scenario3":
        this.commonRandom ??= this.randomValues();
        return [...this.commonRandom];
      case "Scenario4":
        return this.shuffled();
      case "Scenario5":
        this.commonConsistent ??= this.shuffled();
        return [...this.commonConsistent];
    }
  }

  private ascending(): number[] {
    const result: number[] = [];
    for (let i = 0; i < this.count_; i++) {
      result.push(Math.max(1, Math.round(((i + 1) * this.maxValue_) / this.count_)));
    }
    return result;
  }

  private randomValues(): number[] {
    const result: number[] = [];
    for (let i = 0; i < this.count_; i++) {
      result.push(1 + Math.floor(this.random() * this.maxValue_));
    }
    return result;
  }

  private shuffled(): number[] {
    const a = this.ascending();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  private static checkCount(count: number): number {
    if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
      throw new RangeError(`Count must be a whole number from 1 to ${MAX_COUNT}, got ${count}`);
    }
    return count;
  }

  private static checkMax(maxValue: number): number {
    if (!Number.isInteger(maxValue) || maxValue < 1) {
      throw new RangeError(`MaxValue must be a whole number of at least 1, got ${maxValue}`);
    }
    return maxValue;
  }
}
