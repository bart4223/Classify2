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
- Phase 5 (extras) is definitely part of the project

## Phase 0 - Preparation

- [x] Read the old source (JavaFX, 1,750 lines; external library Uniwork is not needed any more)
- [x] README.md and ToDo.md
- [ ] Bart4223 confirms the plan, then Phase 1 starts

## Phase 1 - Core: steps and algorithms

Goal: all algorithms sort correctly and deliver their steps. No UI yet.

- [ ] Project setup (TypeScript, esbuild, node:test, `dist/Classify.html`)
- [ ] Step model: compare(i, j), swap(i, j), write(i, value), finished
- [ ] Element generator with scenarios 1 to 5 (common data shared between windows)
- [ ] Port: Bubble, Bubble II, Bubble III, Insert, Select
- [ ] Port: Merge, Quick, Slow
- [ ] Counters: comparisons, swaps/writes, total steps
- [ ] Tests: each algorithm sorts every scenario, replaying the steps gives the sorted result

Milestone: `npm test` is green for all algorithms.

## Phase 2 - Configuration

Goal: load the old configuration files.

- [ ] Small XML reader in the core (no DOM, works in node and browser)
- [ ] Config model: name, description, count, max value, tick generator, items
- [ ] Validation with clear error messages (unknown algorithm or scenario, bad numbers)
- [ ] The four old samples as test fixtures
- [ ] Built-in samples to pick from, load from file (file dialog without filter)

Milestone: `SAMPLE01` to `SAMPLE04` load and produce the same setup as in the old app.

## Phase 3 - User interface

Goal: a working app like the old one.

- [ ] Page layout, controller panel (Config, Show, Close, Init, Run/Stop, Step, Clear Log)
- [ ] One movable panel per algorithm with bar and point view
- [ ] Per-panel log with start, progress, time and totals
- [ ] Tick generator (interval x 10 ms) and step by step mode
- [ ] Tick indicator, canvas with devicePixelRatio, shared animation ticker
- [ ] Browser check with Playwright

Milestone: sample 04 (SlowSort, Bubble, Quick on the same data) runs side by side.

## Phase 4 - Console, restore, Mac app

- [ ] Small console in the app (commands from one table, help and autocomplete from the same table)
- [ ] "Restore on start" checkbox, saved state per user (default off)
- [ ] Mac app polish: dock icon, application menu, quit with Cmd+Q
- [ ] Download of the log as text

## Phase 5 - Extras

- [ ] Step back and forward (steps are recorded, so this is a replay position)
- [ ] Comparison view with counters per algorithm (comparisons, swaps, time)
- [ ] More algorithms (candidates: Heap, Shell, Cocktail, Gnome, Radix)
- [ ] Edit the configuration inside the app and save it as XML

Further wishes between the phases are added here as they come up.

## Phase 6 - Wiki

- [ ] One short GIF per phase (640x480, no header), recorded with `tools/make_gifs.py`
- [ ] English headings in `wiki.md`, matching the phase titles in this file
