# Test results — 2026-11-26

Environment: Linux container, Node 22, Chromium 1243 (Playwright 1.63) with **software WebGL**, iPhone 15 Pro
emulation (393×852 @3x, touch). No WebKit / real GPU available (see KNOWN_ISSUES.md).

| Gate | Command | Result |
|---|---|---|
| Typecheck (strict) | `tsc -b` | ✅ 0 errors |
| Lint (incl. no `any`, hooks, layer imports) | `eslint .` | ✅ 0 problems |
| Architecture layers / no cycles | `depcruise src` | ✅ 0 violations (121 modules, 463 deps) |
| Unit + integration | `vitest run` | ✅ **63 / 63 passed** |
| Domain dates across timezones | `TZ=Pacific/Kiritimati`, `America/Los_Angeles`, `Asia/Riyadh` | ✅ passed |
| End-to-end (iPhone viewport) | `playwright test` | ✅ **7 / 7 passed** |
| Production build | `vite build` | ✅ |
| Dependency audit (runtime) | `npm audit --omit=dev` | ✅ 0 vulnerabilities |

## End-to-end scenarios (each also asserts: no page errors, no console errors, no request leaving the local origin)
1. Boots in Arabic RTL with the WebGL scene; TODAY label shows the device's local date.
2. Create → edit → reload (persisted) → search → delete → undo, all through the UI.
3. Camera: drag travels forward in time; zoom rail switches year/decade; «اليوم» returns to TODAY.
4. Scenario: sandbox edits leave the main timeline unchanged; review → apply-all writes to main; back to main.
5. Enter a sub-timeline and return.
6. 2000 events: renders, labels placed, 27 draw calls (software renderer ~20 fps — not representative of iPhone).
7. Data survives closing and relaunching the browser (persistent profile).

## Unit & integration tests (verbatim list)
```
✓ tests/unit/domain/scenarios.test.ts > scenarios > forks a copy with originIds and remapped dependencies; base untouched
✓ tests/unit/domain/scenarios.test.ts > scenarios > diffs added, modified (with day delta) and removed items
✓ tests/unit/domain/scenarios.test.ts > scenarios > applies everything atomically and leaves an equivalent base
✓ tests/unit/domain/scenarios.test.ts > scenarios > blocks a partial apply whose dependency is missing and computes the closure
✓ tests/unit/domain/scenarios.test.ts > scenarios > blocks deleting a base item that other kept base items depend on
✓ tests/unit/domain/scenarios.test.ts > scenarios > compares multiple scenarios of the same base side by side
✓ tests/integration/migrations.test.ts > IndexedDB schema & migrations > upgrading to a future version preserves existing user data
✓ tests/integration/migrations.test.ts > IndexedDB schema & migrations > skips corrupt records on load instead of crashing, and reports them
✓ tests/integration/migrations.test.ts > IndexedDB schema & migrations > aborts the whole transaction when one write fails (atomic commit)
✓ tests/integration/service.test.ts > ChronosService + IndexedDB > seeds the main timeline and categories exactly once
✓ tests/integration/service.test.ts > ChronosService + IndexedDB > creates, updates and deletes past, future and same-day events; survives reopening
✓ tests/integration/service.test.ts > ChronosService + IndexedDB > rejects invalid items and dependency cycles without writing
✓ tests/integration/service.test.ts > ChronosService + IndexedDB > undo/redo history persists across reopening and covers deletes
✓ tests/integration/service.test.ts > ChronosService + IndexedDB > keeps memory unchanged and reports an error when storage fails
✓ tests/integration/service.test.ts > ChronosService + IndexedDB > deleting a category keeps its items; deleting an item cascades its sub-timeline and unlinks dependents
✓ tests/integration/service.test.ts > ChronosService + IndexedDB > scenario edits never touch the main timeline until applied; apply is one undoable step
✓ tests/integration/service.test.ts > ChronosService + IndexedDB > partial apply adds only the selected change
✓ tests/integration/service.test.ts > ChronosService + IndexedDB > simulation never writes; committing it is explicit and undoable
✓ tests/integration/service.test.ts > ChronosService + IndexedDB > persists settings
✓ tests/unit/domain/validation.test.ts > validateItem > accepts a well-formed event
✓ tests/unit/domain/validation.test.ts > validateItem > requires a non-empty title
✓ tests/unit/domain/validation.test.ts > validateItem > requires a period to have an end date not before its start
✓ tests/unit/domain/validation.test.ts > validateItem > forbids end dates on non-periods
✓ tests/unit/domain/validation.test.ts > validateItem > rejects importance outside 1..5 and self dependency
✓ tests/unit/layout/layout.test.ts > timeScale > maps named levels to anchors and is strictly decreasing (zoom out = more days per unit)
✓ tests/unit/layout/layout.test.ts > semantic LOD > shows everything when zoomed in and only milestones / high importance at decade scale
✓ tests/unit/layout/layout.test.ts > clustering > merges neighbours closer than minGap, keeps chronological order, never reorders
✓ tests/unit/layout/layout.test.ts > clustering > keeps same-day items together and singletons separate
✓ tests/unit/layout/layout.test.ts > clustering > lets the highest-priority member lead the cluster
✓ tests/unit/layout/layout.test.ts > label placement > places by priority and never overlaps
✓ tests/unit/layout/layout.test.ts > label placement > respects the maximum count and the viewport
✓ tests/unit/layout/layout.test.ts > ruler ticks > uses month boundaries at month zoom with years as majors
✓ tests/unit/layout/layout.test.ts > ruler ticks > uses year boundaries at year zoom and caps the count
✓ tests/unit/layout/layout.test.ts > label obstacles > never places a label over an obstacle such as the TODAY orb
✓ tests/unit/layout/layout.test.ts > frame monitor > reports after the real elapsed window even at very low frame rates
✓ tests/unit/domain/impact.test.ts > simulateShift > cascades a delay through a dependency chain preserving durations
✓ tests/unit/domain/impact.test.ts > simulateShift > absorbs delays into slack in push mode
✓ tests/unit/domain/impact.test.ts > simulateShift > pulls dependents earlier only in preserve-gaps mode
✓ tests/unit/domain/impact.test.ts > simulateShift > never moves pinned items (completed / actual date) and reports a conflict instead
✓ tests/unit/domain/impact.test.ts > simulateShift > does not mutate its inputs
✓ tests/unit/domain/dependencies.test.ts > dependencies > detects that a new dependency would close a cycle (chain a→b→c)
✓ tests/unit/domain/dependencies.test.ts > dependencies > finds existing cycles and orders acyclic graphs topologically
✓ tests/unit/domain/dependencies.test.ts > dependencies > reports violated, missing and period-aware finish-start constraints
✓ tests/unit/domain/dependencies.test.ts > dependencies > supports start-start dependencies
✓ tests/unit/presentation/sceneModel.test.ts > buildSceneModel > includes only the current timeline, colors by category and keeps kinds
✓ tests/unit/presentation/sceneModel.test.ts > buildSceneModel > positions at the actual date and keeps the planned date as a ghost
✓ tests/unit/presentation/sceneModel.test.ts > buildSceneModel > filters without dropping the selected item and links dependencies of the selection
✓ tests/unit/presentation/sceneModel.test.ts > buildSceneModel > marks sandboxes with the sandbox visual variant
✓ tests/unit/domain/calendarDate.test.ts > CalendarDate > parses valid ISO dates and rejects invalid ones
✓ tests/unit/domain/calendarDate.test.ts > CalendarDate > round-trips through day numbers
✓ tests/unit/domain/calendarDate.test.ts > CalendarDate > adds days across month/year/leap boundaries
✓ tests/unit/domain/calendarDate.test.ts > CalendarDate > builds today from local calendar components, never shifting by timezone
✓ tests/unit/domain/changeSet.test.ts > ChangeSet > applies create, update and delete
✓ tests/unit/domain/changeSet.test.ts > ChangeSet > does not mutate the input document
✓ tests/unit/domain/changeSet.test.ts > ChangeSet > rejects stale changes atomically
✓ tests/unit/domain/changeSet.test.ts > ChangeSet > inverts so that apply(invert(cs)) restores the original document
✓ tests/unit/shared/observable.test.ts > createObservable > notifies subscribers with next and previous state
✓ tests/unit/shared/observable.test.ts > createObservable > does not notify when the reference is unchanged
✓ tests/unit/shared/observable.test.ts > createObservable > unsubscribes
✓ tests/unit/domain/search.test.ts > search & filter > normalizes Arabic letter variants and diacritics
✓ tests/unit/domain/search.test.ts > search & filter > matches title and notes, past and future, case-insensitively
✓ tests/unit/domain/search.test.ts > search & filter > filters by category, status, kind and date range without altering items
✓ tests/unit/domain/search.test.ts > search & filter > returns results in chronological order
```
