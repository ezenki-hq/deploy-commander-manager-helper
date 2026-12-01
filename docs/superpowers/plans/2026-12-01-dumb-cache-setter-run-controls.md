# Dumb Cache Setter Run Controls Implementation Plan

> Use `superpowers:executing-plans` in Luna. Check off steps as they are verified. Continue through the full build and final review.

**Goal** — Give Dumb Cache Setter the same run based button selection and default queue event display as Dumb Cache.

**Architecture** — Share the default queue history, run reconciliation, and button selection between the two example managers. Each manager supplies its own install and teardown callbacks, labels, and section body. Reuse the event source from `ManagerInterfaceRoot` and the React SDK's `LatestRunEvent`.

**Tech stack** — TypeScript, React, installer-interface, Vitest, and npm workspaces.

## Design and constraints

Extract shared behavior under `examples/managers/shared/`. Copying the logic would be a smaller initial edit, but would leave two implementations of the same state transitions and polling. A public SDK lifecycle API would broaden the change unnecessarily. The SDK change here is limited to a React render guard for a selector that returns `null`.

Keep the Setter connection picker, default port `8081`, `Install Setter` label, and existing `installSetter` preflight. Read the current connection and port when the action is clicked. Teardown uses the existing `buildSetterTeardown` and requires no selected connection. No install or teardown runs are started by loading, receiving an event, or editing a field.

| Latest default queue run | Setter action |
| --- | --- |
| No run or completed teardown | Install Setter |
| Completed setup | Tear down |
| Failed setup or teardown | Retry the same action |
| Queued or running setup or teardown | Show the matching button disabled |
| History still loading or unknown action/status | No button |

Use checked installer-interface reads scoped to the wire. Omit the queue argument for the default queue. A named queue such as `main` is distinct. Keep the latest event hidden until a structured event arrives for the default queue. Use event delivery for event display and poll run history every two seconds while a run is active or an accepted start is being reconciled. Follow both integration guides in `docs/integrations/`.

## Task 1 — Share the deployment behavior

**Files** — Add `examples/managers/shared/RunDeploymentSection.tsx` and `examples/managers/shared/deployment-run-state.ts`. Adapt `examples/managers/dumb-cache/src/CacheDeploymentSection.tsx` and its `run-state.ts` tests. Keep existing tests at the original manager entry point.

- [x] Extract the current checked default queue pagination and checked run lookup from `dumb-cache/src/run-state.ts`. Share the button selection policy with install and teardown descriptors whose callbacks return `Promise<{ id: string }>`. Keep all deployment metadata and connection preflight inside the callers.
- [x] Move the section lifecycle into `RunDeploymentSection`. Accept `wire`, `events`, `title`, `description`, install and teardown descriptors, and section body content. Render `ConfigurationSection` with its `runAction` option and place `LatestRunEvent` after the body content. Keep history errors and action errors in the section status.
- [x] Carry over initial history reads, refresh on default queue notifications, and polling. Invalidate older read results when a newer refresh starts, a run is accepted, or the section unmounts. Hold the submitted action disabled during reconciliation. Reject a lookup for a different ID or queue, and prevent an older history row from replacing a checked accepted run while the list catches up.
- [x] Wrap the shared section from `CacheDeploymentSection` with the existing Dumb Cache body, action labels, and run payloads. Use an empty action map in the React `ConfigurationSection` when a selector returns `null` and there are no static actions, keeping its action runner mounted. Add a regression case to `test/react-configuration.test.mjs` proving `null` renders no button and the section body stays visible.

## Task 2 — Wire Setter and verify

**Files** — Modify `examples/managers/dumb-cache-setter/src/main.tsx`. Extract a renderable `DumbCacheSetterManager` to `examples/managers/dumb-cache-setter/src/DumbCacheSetterManager.tsx` so it can be tested without mounting the entry point. Add `examples/managers/dumb-cache-setter/src/manager.test.tsx`.

- [x] Pass the `events` argument from `ManagerInterfaceRoot` to Setter. Keep its existing `ConnectionSection` and local port input. Replace its two static actions with `RunDeploymentSection` fed by `installSetter(wire, selectedId, port)` and `createCoreActions(wire).startRun(buildSetterTeardown)`. Feed the returned run IDs back into the shared reconciliation logic.
- [x] Add a recording wire test for Setter. Verify empty history offers only Install Setter, queued/running runs disable the matching action, completed setup offers only Tear down, completed teardown restores Install Setter, failures retry the matching action, and unknown states show neither. Exercise a valid install using the selected connection and edited port, and teardown with no connection. Confirm read-only activity makes no start request. Verify the event display ignores a named queue, shows the default queue event, and survives the resulting history refresh.
- [x] Run focused manager tests. Preserve Dumb Cache coverage for stale history, out of order reads, and missed terminal events. Add a regression case for a still-stale list after the shared section has checked an accepted run by ID.
- [x] Run `npm ci`, `npm run build`, `npm run format:check`, and `git diff --check`. Compare the final diff to the button table and both managers' existing deployment inputs. Report live Deploy Commander behavior as unverified unless it was exercised. Report merge status if a worktree was used.
