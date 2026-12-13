# Classify

Classify visualizes and compares sorting algorithms. Every algorithm runs in its own window on the
same data, step by step or driven by a tick generator, so you can watch how differently they work
and how many steps they need.

This is a rebuild of the old Java/JavaFX application
([bart4223/Classify](https://github.com/bart4223/Classify), 2013) as a single-file web app that
also runs as a Mac app. The old XML sample files still load unchanged.

## Features

- One window per algorithm, each with a bar or point view and its own log
- A controller to configure, initialise, run/stop and step all windows together
- Step by step mode or tick generator mode (interval = value x 10 ms)
- Several start-data scenarios, including "common" ones so all windows sort identical data
- Loads the old XML configuration files (`SAMPLE01` to `SAMPLE04` are the test fixtures)

## Algorithms

| Class name (as used in the config) | Description |
|---|---|
| `BubbleSortAlgorithm` | Classic bubble sort |
| `BubbleSortStepIIAlgorithm` | Bubble sort that stops as soon as a pass makes no swap |
| `BubbleSortStepIIIAlgorithm` | Bubble sort that only walks up to the last swap position |
| `InsertSortAlgorithm` | Insertion sort |
| `SelectSortAlgorithm` | Selection sort |
| `MergeSortAlgorithm` | Merge sort |
| `QuickSortAlgorithm` | Quick sort (pivot in the middle) |
| `SlowSortAlgorithm` | Slow sort, deliberately inefficient |

## Using it

1. Open **Config**, pick a sample (or open a file) and press **Load**. One window per algorithm appears.
2. **Run** starts the tick generator, **Step** advances every window by one step, **Init** creates new data.
3. Windows can be dragged by their title bar. **Close** and **Show** hide and show all of them.
4. In every window: Bar or Point view, counters (steps, comparisons, swaps, writes) and its own log.
5. Colours: orange = compared, red = swapped or written, blue = sorted.

## Configuration

A configuration is an XML file. Everything except the items is optional (defaults: 42 elements, max value 400,
tick generator on, interval 5). Problems are reported with line numbers:

```xml
<ClassifyManager>
    <Name>SAMPLE01</Name>
    <Description>Sample 01</Description>
    <ElementGenerator>
        <Count>30</Count>
        <MaxValue>100</MaxValue>
    </ElementGenerator>
    <TickGenerator>
        <Enabled>true</Enabled>
        <Interval>5</Interval>
    </TickGenerator>
    <Items>
        <Item>
            <SortAlgorithm>BubbleSortAlgorithm</SortAlgorithm>
            <Scenario>Scenario4</Scenario>
        </Item>
    </Items>
</ClassifyManager>
```

- `Name`, `Description`: name and description of the sample
- `ElementGenerator/Count`: number of generated elements
- `ElementGenerator/MaxValue`: maximum value of generated elements
- `TickGenerator/Enabled`: `true` = tick generator driven, `false` = step by step
- `TickGenerator/Interval`: interval = value x 10 ms
- `Items/Item/SortAlgorithm`: class name of the algorithm (see table above)
- `Items/Item/Scenario`: how the start data is generated (see below)

### Scenarios

| Scenario | Start data |
|---|---|
| `Scenario1` | Reversed sorted values |
| `Scenario2` | Randomized values (new for every window) |
| `Scenario3` | Common randomized values (identical for all windows) |
| `Scenario4` | Consistently randomized values (sorted, then shuffled by random swaps) |
| `Scenario5` | Common consistently randomized values (identical for all windows) |

## Development

- TypeScript, bundled with esbuild into one HTML file (`dist/Classify.html`)
- Core without DOM (`src/core`: steps, generator, algorithms, run, xml, config), tested with `node:test`
- `samples/` holds the four old sample files, unchanged. They are test data and built-in samples
- `npm install`, `npm test`, `npm run check` (types), `npm run build`
- UI separated (`ui.ts`, `page.html`), checked in the browser with Playwright
- Algorithms produce a list of steps (compare, swap, write) that the UI replays. This makes
  pause, single step, speed and stepping back possible without threads.

See [ToDo.md](ToDo.md) for the phases and their status.

## History

    2013        First version in Java/JavaFX
    2026-12     Rebuild as web/Mac app (in progress)
