# Classify - ToDo

Status: `[ ]` open, `[~]` in progress, `[x]` done. Every phase is delivered on its own and tested
by Bart4223 before the next one starts.

## Decisions so far

- One window (movable panel) per algorithm, like the old app and like Grids/Clocks
- Old XML sample files must load unchanged
- Algorithms produce steps, the UI replays them (no threads, no busy waiting)
- Steps are counted in a comparable way: comparisons and swaps/writes separately
  (the old version counted something different per algorithm)
- Name stays Classify
- Generator: values stay within 1..MaxValue (the old Scenarios 1, 4 and 5 ignored MaxValue). Scenario 4 and 5 are the evenly
  spaced values in random order (old: only 100 random swaps, the last element never moved). Common data is created lazily
  (old: crash when a common scenario ran before Init)
- Insertion sort has no sentinel element (the old one added a 0 at the front of the list while sorting)
- Compare steps against a held value (pivot, insertion key) use index -1, merge sort compares use the source positions
- Stepping back is already part of the core (SortRun.back); phase 5 only adds the buttons
- Config: bad numbers are errors with line numbers (the old app silently used 0); all problems are listed at once; unknown or
  doubled elements only give warnings. Defaults for missing parts are the ones of the old app (42 elements, max 400, tick
  generator on) and interval 5 as in all samples. Limits: Count 1 to 1000, Interval 1 to 1000, at least one Item
- The help text is generated from the algorithm and scenario tables, so it cannot get out of date
- One tick = one step of every window, so the step counter of a window is also its tick counter. The tick generator drives
  all windows from one shared ticker, long pauses (hidden tab) are not caught up
- After Load the windows appear with fresh data, so Run works right away (the old app needed Show and Init first).
  The configuration window closes after a clean load and stays open when there were warnings
- Close/Show hide and show all windows, every window also has its own close button. "Quit" is gone (as in Clocks)
- In step by step mode Run is disabled and Step is used. Mode and interval can be changed in the controller at any time
- Running stops by itself when every window is sorted. Init stops, creates new data and keeps the logs
- Chart colours: orange = compared, red = swapped or written, green = bars, blue = sorted. The grey dot blinks while running
- The console, the buttons and the application menu all run the same commands from one table (`src/core/commands.ts`), so
  they cannot drift apart. Commands can be abbreviated when unique (`ste` = `step`). Tab completes, arrow keys walk the history
- "Restore on start" is off by default. It saves the loaded configuration text, tick mode and interval. When it is off nothing
  else is kept (switching it off clears what was saved). The state lives in the private db document of the user and in
  localStorage; broken data is ignored, numbers are clamped. Saving waits for a pause of 0.8 s and writes only changes
- Cmd+Q and the About/Settings items come from Claude's own first menu of the Mac app; the Classify menu adds File/Run/Windows
  items and keeps the Edit menu (so copy and paste work)
- Stepping back: the session counts ticks. Every window is at step min(ticks, its own total), so windows that finished earlier stay
  where they are until the tick count gets down to their end. Start, progress and end lines of the log are written only once,
  also when stepping back and forward again
- New algorithms are named like the old ones (`HeapSortAlgorithm`, ...). Radix sort only writes (no compares, no swaps)
- Saved files cannot have the extension `.xml` (allowlist of the file saving), so configurations are saved as `Name.xml.txt`
- The editor helps with maintaining configurations: hints with limits per field, a description per window row, live check
  (`checkConfig` in the core: errors block, warnings only note), move/copy/remove per window
- Phase 5 (extras) is definitely part of the project

## Phase 0 - Preparation

- [x] Read the old source (JavaFX, 1,750 lines; external library Uniwork is not needed any more)
- [x] README.md and ToDo.md
- [x] Bart4223 confirmed the plan

## Phase 1 - Core: steps and algorithms

Goal: all algorithms sort correctly and deliver their steps. No UI yet.

- [x] Project setup (TypeScript, esbuild, node:test, `dist/Classify.html`)
- [x] Step model: compare(i, j), swap(i, j), write(i, value), finished
- [x] Element generator with scenarios 1 to 5 (common data shared between windows)
- [x] Port: Bubble, Bubble II, Bubble III, Insert, Select
- [x] Port: Merge, Quick, Slow
- [x] Counters: comparisons, swaps/writes, total steps
- [x] Tests: each algorithm sorts every scenario, replaying the steps gives the sorted result

Milestone: `npm test` is green for all algorithms. (Done: 60 tests; `dist/Classify.html` shows a small table of all algorithms with their counters.)

## Phase 2 - Configuration

Goal: load the old configuration files.

- [x] Small XML reader in the core (no DOM, works in node and browser)
- [x] Config model: name, description, count, max value, tick generator, items
- [x] Validation with clear error messages (unknown algorithm or scenario, bad numbers)
- [x] The four old samples as test fixtures
- [x] Six more samples (05 to 10) for typical comparisons, all tested to run to a sorted end
- [x] Built-in samples to pick from, load from file (file dialog without filter)

Milestone: `SAMPLE01` to `SAMPLE04` load and produce the same setup as in the old app. (Done: 87 tests; the page loads samples and files and shows every item sorting once.)

## Phase 3 - User interface

Goal: a working app like the old one.

- [x] Page layout, controller panel (Config, Show, Close, Init, Run/Stop, Step, Clear Log)
- [x] One movable panel per algorithm with bar and point view
- [x] Per-panel log with start, progress, time and totals
- [x] Tick generator (interval x 10 ms) and step by step mode
- [x] Tick indicator, canvas with devicePixelRatio, shared animation ticker
- [x] Browser check with Playwright

Milestone: sample 04 (SlowSort, Bubble, Quick on the same data) runs side by side. (Done: 110 tests plus a browser check with a fake clock that runs all four samples.)

## Phase 4 - Console, restore, Mac app

- [x] Small console in the app (commands from one table, help and autocomplete from the same table)
- [x] "Restore on start" checkbox, saved state per user (default off)
- [x] Mac app polish: dock icon, application menu (Cmd+Q comes from Claude's own menu)
- [x] Download of the log as text ("Save Log" button and `savelog` command)
- [x] "Modern look" checkbox (rounded light look, `look classic|modern`); it is part of the restored settings
- [x] Dark appearance that follows the system (`prefers-color-scheme`) for the classic and the modern look, charts included; no checkbox

Milestone: everything can be done from the console; with "Restore on start" the app comes back as it was left.
(Done: 135 tests plus a browser check with a fake clock and fake db, user, downloads and desktop capabilities.
The menu and its keys only exist in the installed Mac app and still have to be tested there.)

## Phase 5 - Extras

- [x] Step back and forward (steps are recorded, so this is a replay position)
- [x] Comparison view with counters per algorithm (comparisons, swaps, time)
- [x] More algorithms: Heap, Shell, Cocktail, Gnome, Radix
- [x] Edit the configuration inside the app (form) and save it as XML (`Name.xml.txt`)

Milestone: all 13 algorithms side by side, stepping back and forth, comparison window, own configurations from the editor.
(Done: 176 tests plus a browser check with a fake clock.)

Further wishes between the phases are added here as they come up.

## Phase 6 - Wiki

- [x] One short GIF per phase (640x480, no header), recorded with `tools/make_gifs.py` (phases 1 to 5, phase 0 has none)
- [x] English headings in `wiki.md`, matching the phase titles in this file
