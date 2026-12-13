import type { AlgorithmInfo, Step } from "./types.ts";

// Every function mutates the array it gets and yields a step for each action, after the
// action has happened. The steps are the only thing the UI needs to replay the sort.

const cmp = (i: number, j: number): Step => ({ kind: "compare", i, j });

function swap(a: number[], i: number, j: number): Step {
  const x = a[i];
  a[i] = a[j];
  a[j] = x;
  return { kind: "swap", i, j };
}

function put(a: number[], i: number, value: number): Step {
  const prev = a[i];
  a[i] = value;
  return { kind: "write", i, value, prev };
}

function* bubble(a: number[]): Generator<Step, void, void> {
  for (let n = a.length; n > 1; n--) {
    for (let i = 0; i < n - 1; i++) {
      yield cmp(i, i + 1);
      if (a[i] > a[i + 1]) yield swap(a, i, i + 1);
    }
  }
}

/** Stops as soon as a pass does not swap anything. */
function* bubbleII(a: number[]): Generator<Step, void, void> {
  let n = a.length;
  let swapped: boolean;
  do {
    swapped = false;
    for (let i = 0; i < n - 1; i++) {
      yield cmp(i, i + 1);
      if (a[i] > a[i + 1]) {
        yield swap(a, i, i + 1);
        swapped = true;
      }
    }
    n--;
  } while (swapped);
}

/** Only walks up to the position of the last swap of the previous pass. */
function* bubbleIII(a: number[]): Generator<Step, void, void> {
  let n = a.length;
  do {
    let newN = 1;
    for (let i = 0; i < n - 1; i++) {
      yield cmp(i, i + 1);
      if (a[i] > a[i + 1]) {
        yield swap(a, i, i + 1);
        newN = i + 1;
      }
    }
    n = newN;
  } while (n > 1);
}

/** The key is held outside the array, larger elements are shifted up by one. */
function* insertion(a: number[]): Generator<Step, void, void> {
  for (let i = 1; i < a.length; i++) {
    const x = a[i];
    let j = i - 1;
    while (j >= 0) {
      yield cmp(j, -1);
      if (!(x < a[j])) break;
      yield put(a, j + 1, a[j]);
      j--;
    }
    if (j + 1 !== i) yield put(a, j + 1, x);
  }
}

function* selection(a: number[]): Generator<Step, void, void> {
  for (let i = 0; i < a.length - 1; i++) {
    let k = i;
    for (let j = i + 1; j < a.length; j++) {
      yield cmp(j, k);
      if (a[j] < a[k]) k = j;
    }
    if (k !== i) yield swap(a, i, k);
  }
}

/**
 * Top-down merge sort. The range is copied to a helper array (not a step), then the merged
 * result is written back into the array. Compare indices are the positions the compared
 * values came from.
 */
function* merge(a: number[]): Generator<Step, void, void> {
  const aux = new Array<number>(a.length);
  function* sort(lo: number, hi: number): Generator<Step, void, void> {
    if (lo >= hi) return;
    const mid = (lo + hi) >> 1;
    yield* sort(lo, mid);
    yield* sort(mid + 1, hi);
    for (let k = lo; k <= hi; k++) aux[k] = a[k];
    let i = lo;
    let j = mid + 1;
    for (let k = lo; k <= hi; k++) {
      if (i > mid) {
        yield put(a, k, aux[j++]);
      } else if (j > hi) {
        yield put(a, k, aux[i++]);
      } else {
        yield cmp(i, j);
        if (aux[j] < aux[i]) yield put(a, k, aux[j++]);
        else yield put(a, k, aux[i++]);
      }
    }
  }
  yield* sort(0, a.length - 1);
}

/** Hoare partitioning with the middle element as pivot. */
function* quick(a: number[]): Generator<Step, void, void> {
  function* part(lo: number, up: number): Generator<Step, void, void> {
    let i = lo;
    let j = up;
    const x = a[(lo + up) >> 1];
    do {
      while (true) {
        yield cmp(i, -1);
        if (!(a[i] < x)) break;
        i++;
      }
      while (true) {
        yield cmp(j, -1);
        if (!(x < a[j])) break;
        j--;
      }
      if (i <= j) {
        if (i !== j) yield swap(a, i, j);
        i++;
        j--;
      }
    } while (i <= j);
    if (lo < j) yield* part(lo, j);
    if (i < up) yield* part(i, up);
  }
  if (a.length > 1) yield* part(0, a.length - 1);
}

/** Slow sort ("multiply and surrender"): deliberately inefficient. */
function* slow(a: number[]): Generator<Step, void, void> {
  function* sort(i: number, j: number): Generator<Step, void, void> {
    if (i >= j) return;
    const m = (i + j) >> 1;
    yield* sort(i, m);
    yield* sort(m + 1, j);
    yield cmp(j, m);
    if (a[j] < a[m]) yield swap(a, j, m);
    yield* sort(i, j - 1);
  }
  yield* sort(0, a.length - 1);
}

export const ALGORITHMS: readonly AlgorithmInfo[] = [
  { name: "BubbleSortAlgorithm", title: "BubbleSort-Algorithm", description: "Classic bubble sort", run: bubble },
  {
    name: "BubbleSortStepIIAlgorithm",
    title: "BubbleSort-Step-II-Algorithm",
    description: "Bubble sort that stops as soon as a pass makes no swap",
    run: bubbleII,
  },
  {
    name: "BubbleSortStepIIIAlgorithm",
    title: "BubbleSort-Step-III-Algorithm",
    description: "Bubble sort that only walks up to the last swap position",
    run: bubbleIII,
  },
  { name: "InsertSortAlgorithm", title: "InsertSort-Algorithm", description: "Insertion sort", run: insertion },
  { name: "SelectSortAlgorithm", title: "SelectSort-Algorithm", description: "Selection sort", run: selection },
  { name: "MergeSortAlgorithm", title: "MergeSort-Algorithm", description: "Merge sort", run: merge },
  { name: "QuickSortAlgorithm", title: "QuickSort-Algorithm", description: "Quick sort (pivot in the middle)", run: quick },
  { name: "SlowSortAlgorithm", title: "SlowSort-Algorithm", description: "Slow sort, deliberately inefficient", run: slow },
];

export function findAlgorithm(name: string): AlgorithmInfo | undefined {
  return ALGORITHMS.find((x) => x.name === name);
}

export function getAlgorithm(name: string): AlgorithmInfo {
  const found = findAlgorithm(name);
  if (!found) {
    throw new Error(`Unknown sort algorithm "${name}". Available: ${ALGORITHMS.map((x) => x.name).join(", ")}`);
  }
  return found;
}
