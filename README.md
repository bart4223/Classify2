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
- **Back** goes one step back in all windows (and **Step** forward again), the logs stay clean
- **Compare** shows all algorithms side by side: steps with a bar, compares, swaps, writes, time and rank
- An editor in the configuration window to build a configuration with a form and save it as a file
- A small console with Tab completion and history (all commands are also on the buttons and in the Mac menu)
- "Restore on start": the app comes back with the last configuration and settings
- The logs of all windows can be saved as a text file
- "Modern look" checkbox: a lighter, rounded look next to the classic grey one
- Dark appearance: both looks follow the system setting (light or dark) automatically, including the charts; there is no extra switch
- Runs as a Mac app, with its own icon and menu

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
| `HeapSortAlgorithm` | Heap sort (max-heap in the array) |
| `ShellSortAlgorithm` | Shell sort (gaps 1, 4, 13, 40, ...) |
| `CocktailSortAlgorithm` | Cocktail shaker sort, bubble sort in both directions |
| `GnomeSortAlgorithm` | Gnome sort, swaps and steps back |
| `RadixSortAlgorithm` | Radix sort (least significant digit first, base 10), only writes |

## Using it

1. Open **Config**, pick a sample (or open a file) and press **Load**. One window per algorithm appears.
2. **Run** starts the tick generator, **Step** advances every window by one step, **Init** creates new data.
3. Windows can be dragged by their title bar. **Close** and **Show** hide and show all of them.
4. In every window: Bar or Point view, counters (steps, comparisons, swaps, writes) and its own log.
5. Colours: orange = compared, red = swapped or written, blue = sorted.
6. **Back** undoes one step in every window, **Step** replays it. **Compare** opens the comparison window.
   The **Editor** in the configuration window builds a configuration with a form; **Save XML...** saves it.
   The editor explains every field with its limits, describes each window's algorithm and scenario, marks wrong fields
   in red and checks the whole form after each change (errors block loading and saving, notes only point at oddities).
   Windows can be moved up and down, copied and removed.
   Saving files does not allow the extension `.xml`, so the file is called `Name.xml.txt`: rename it to use it elsewhere
   (loading a file has no filter and takes it as it is).
7. **Save Log** writes the logs of all windows into one text file.
8. **Restore on start** (off by default) loads the last configuration, tick mode, interval and look again the next time.

### Console

Press **Console** (or Cmd+K in the Mac app). Tab completes commands and arguments, the arrow keys walk
through the history, Esc closes it. Commands can be abbreviated as long as that is unique (`ste` = `step`).

| Command | What it does |
|---|---|
| `help [command]` | List the commands, or describe one |
| `sample <id>` | Load a built-in sample (`sample 4` or `sample 04`) |
| `load` | Load the text in the configuration window |
| `config` | Show the configuration window |
| `run`, `stop` | Start or stop the tick generator |
| `step [count]` | Advance all windows by one step, or by count steps |
| `back [count]` | Go back one step in all windows, or count steps |
| `init` | Create new data and start over |
| `interval <n>` | Tick interval in units of 10 ms (1 to 1000) |
| `tick on\|off` | Tick generator, or off for step by step |
| `mode bar\|point [window]` | Paint bars or points, in all windows or in one |
| `windows` | List the windows |
| `compare` | Show the comparison window |
| `editor` | Open the configuration editor |
| `saveconfig` | Save the configuration as a file |
| `status` | Show state and counters |
| `clearlog` | Clear all logs |
| `show`, `close` | Show or hide all windows |
| `restore on\|off` | Restore on start |
| `look classic\|modern` | Switch the look |
| `savelog` | Save the logs as a text file |

### Mac app

Installed from Claude as an app, Classify gets a Dock icon and a menu (Classify, Run, Windows, Edit) with
keyboard shortcuts, for example Cmd+R run/stop, Cmd+T step, Cmd+Shift+T back, Cmd+Shift+M compare, Cmd+I init, Cmd+1 to Cmd+9 samples, Cmd+S save log,
Cmd+K console. Cmd+Q comes from Claude's own menu.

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
- Core without DOM (`src/core`: steps, generator, algorithms, run, xml, config, session, console and commands, saved state, log text), tested with `node:test`
- `samples/` holds the four old sample files (01 to 04, unchanged) and six new ones (05 to 10: simple sorts, the fast ones, the bubble family, worst case, a big race with eight algorithms, many duplicates). They are test data and built-in samples
- `npm install`, `npm test`, `npm run check` (types), `npm run build`
- UI separated (`ui.ts`, `page.html`), checked in the browser with Playwright
- `tools/make_gifs.py` records the wiki GIFs (one per phase, 640x480) from `dist/Classify.html` with Playwright on a fake clock: `python3 tools/make_gifs.py dist/Classify.html wiki`. `wiki.md` holds the headings and image links
- Algorithms produce a list of steps (compare, swap, write) that the UI replays. This makes
  pause, single step, speed and stepping back possible without threads.

See [ToDo.md](ToDo.md) for the phases and their status.

## History

    2013        First version in Java/JavaFX
    2026-12     Rebuild as web/Mac app (in progress)
