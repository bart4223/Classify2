// A sorting algorithm does not sort by itself in front of the user, it produces steps.
// The UI (or a test) replays these steps on a copy of the start data.
//
// Index -1 in `j` of a compare step means "against a value that is held outside the array"
// (the pivot of quick sort, the key of insertion sort).

export type CompareStep = { kind: "compare"; i: number; j: number };
export type SwapStep = { kind: "swap"; i: number; j: number };
export type WriteStep = { kind: "write"; i: number; value: number; prev: number };

export type Step = CompareStep | SwapStep | WriteStep;

export type Counts = {
  comparisons: number;
  swaps: number;
  writes: number;
  /** comparisons + swaps + writes */
  steps: number;
};

/** An algorithm works on the array it is given (a private copy) and yields one step per action. */
export type AlgorithmFn = (a: number[]) => Generator<Step, void, void>;

export type AlgorithmInfo = {
  /** Class name as used in the old XML configuration files */
  name: string;
  title: string;
  description: string;
  run: AlgorithmFn;
};
