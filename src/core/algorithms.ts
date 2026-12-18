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

/** Max-heap in the array, then the largest element is moved to the end again and again. */
function* heap(a: number[]): Generator<Step, void, void> {
  function* siftDown(start: number, end: number): Generator<Step, void, void> {
    let root = start;
    while (2 * root + 1 <= end) {
      let child = 2 * root + 1;
      if (child + 1 <= end) {
        yield cmp(child, child + 1);
        if (a[child] < a[child + 1]) child++;
      }
      yield cmp(root, child);
      if (a[root] < a[child]) {
        yield swap(a, root, child);
        root = child;
      } else {
        return;
      }
    }
  }
  const n = a.length;
  for (let start = (n - 2) >> 1; start >= 0; start--) yield* siftDown(start, n - 1);
  for (let end = n - 1; end > 0; end--) {
    yield swap(a, 0, end);
    yield* siftDown(0, end - 1);
  }
}

/** Insertion sort over shrinking gaps (1, 4, 13, 40, ... as suggested by Knuth). */
function* shell(a: number[]): Generator<Step, void, void> {
  let gap = 1;
  while (gap * 3 + 1 < a.length) gap = gap * 3 + 1;
  for (; gap >= 1; gap = (gap - 1) / 3) {
    for (let i = gap; i < a.length; i++) {
      for (let j = i; j >= gap; j -= gap) {
        yield cmp(j - gap, j);
        if (!(a[j - gap] > a[j])) break;
        yield swap(a, j - gap, j);
      }
    }
  }
}

/** Bubble sort that walks forth and back ("shaker sort"). */
function* cocktail(a: number[]): Generator<Step, void, void> {
  let lo = 0;
  let hi = a.length - 1;
  while (lo < hi) {
    let last = lo;
    for (let i = lo; i < hi; i++) {
      yield cmp(i, i + 1);
      if (a[i] > a[i + 1]) {
        yield swap(a, i, i + 1);
        last = i;
      }
    }
    hi = last;
    last = hi;
    for (let i = hi; i > lo; i--) {
      yield cmp(i - 1, i);
      if (a[i - 1] > a[i]) {
        yield swap(a, i - 1, i);
        last = i;
      }
    }
    lo = last;
  }
}

/** One gnome walks along, swaps a wrongly ordered pair and steps back. */
function* gnome(a: number[]): Generator<Step, void, void> {
  let pos = 1;
  while (pos < a.length) {
    yield cmp(pos - 1, pos);
    if (!(a[pos - 1] > a[pos])) {
      pos++;
    } else {
      yield swap(a, pos - 1, pos);
      if (pos > 1) pos--;
      else pos++;
    }
  }
}

/** LSD radix sort, base 10, for whole numbers from 0 up. No comparisons: it only writes. */
function* radix(a: number[]): Generator<Step, void, void> {
  let max = 0;
  for (const v of a) max = Math.max(max, v);
  for (let exp = 1; Math.floor(max / exp) > 0; exp *= 10) {
    const buckets: number[][] = Array.from({ length: 10 }, () => []);
    for (const v of a) buckets[Math.floor(v / exp) % 10].push(v);
    let k = 0;
    for (const b of buckets) {
      for (const v of b) {
        if (a[k] !== v) yield put(a, k, v);
        k++;
      }
    }
  }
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
  { name: "HeapSortAlgorithm", title: "HeapSort-Algorithm", description: "Heap sort (max-heap in the array)", run: heap },
  { name: "ShellSortAlgorithm", title: "ShellSort-Algorithm", description: "Shell sort (gaps 1, 4, 13, 40, ...)", run: shell },
  { name: "CocktailSortAlgorithm", title: "CocktailSort-Algorithm", description: "Cocktail shaker sort, bubble sort in both directions", run: cocktail },
  { name: "GnomeSortAlgorithm", title: "GnomeSort-Algorithm", description: "Gnome sort, swaps and steps back", run: gnome },
  { name: "RadixSortAlgorithm", title: "RadixSort-Algorithm", description: "Radix sort (least significant digit first, base 10), only writes", run: radix },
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
