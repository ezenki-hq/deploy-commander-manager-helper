# Run Actions, Queue Events, and Prettier Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement this plan in Luna. Mark steps as verified as work proceeds and compare the finished implementation with the approved design before handoff.

**Goal** — Give managers reusable run-selected buttons and live queue events, apply them to Dumb Cache, and add Prettier to the SDK and reference manager workspaces.

**Architecture** — Core owns action composition and queue-event state. The four adapters reuse their existing action runners and subscribe through their native lifecycles. Dumb Cache supplies the button policy and reads current run state through the installer interface.

**Tech stack** — TypeScript, React, Vue, Svelte, Angular, installer-interface, npm workspaces, Node test runner, Vitest, and Prettier.

**Approved design** — [Run-selected actions and latest queue events](../specs/2026-11-30-run-action-and-latest-event-design.md).

## Global constraints

- Support Node.js 22.12+ on Node 22, or Node.js 24+, with npm workspaces.
- Publish components and types at the existing package roots. Preserve framework peer versions, package stylesheet paths, strict consumer typing, and existing `actions` usage.
- Use the documented installer interface, trusted wire identity, SDK action lifecycle, and existing setup and teardown payloads. Read the manager interface and runner integration guides before production edits.
- Use exact `sub_queue` identity. An omitted queue identifies the default queue, and the string `main` identifies a named queue.
- Keep formatter changes in a separate commit from behavior changes. Preserve existing user changes and follow the repository's worktree handoff instructions.

## Review focus

1. A manager can keep a static action even when its key matches the generated run-action key. Task 1 covers collisions and shared pending state.
2. An older event lookup finishing after a newer event cannot replace it. Task 2 covers out-of-order lookup completion, sequence duplicates, and retry after a lookup failure.
3. Changing queues or sources cannot show an event from the previous selection. Task 3 covers source and queue changes and detachment.
4. A newer named-queue run or stale history response cannot expose an incorrect or enabled Dumb Cache button. Task 4 covers both races and terminal reconciliation.
5. Generated Svelte and Angular package outputs cannot enter the formatter pass. Task 5 verifies the check after compilation.

## Task 1 — Run-action contract and all four adapters

**Files**

- Core `packages/core/src/configuration/{types,index}.ts`, new `run-action.ts`, and `test/configuration-lifecycle.test.mjs`.
- React `packages/react/src/{types.ts,index.ts,ConfigurationSection.tsx}`, new `RunAction.tsx`, and `test/react-configuration.test.mjs`.
- Vue `packages/vue/src/{types.ts,index.ts,ConfigurationSection.vue}`, new `RunAction.vue`, and `test/vue-configuration.test.mjs`.
- Svelte `packages/svelte/src/{types.ts,index.ts,ConfigurationSection.svelte}`, new `RunAction.svelte`, and `packages/svelte/tests/configuration.test.ts` with an existing or focused host.
- Angular `packages/angular/src/{types.ts,index.ts,configuration-section.component.ts}`, new `run-action.component.ts`, and `packages/angular/tests/{configuration.test.mjs,section-host.component.ts}`.
- Add cases to each adapter's existing `test-types/positive.*` and `test-types/negative.*` fixtures. Update `test/package-exports.test.mjs`.

**Interfaces**

- `RunActionOptions<TData>` has `lastRun: RunSummary | null` and `selectAction: (lastRun: RunSummary | null) => SectionAction<TData> | null`.
- `RunActionProps<TData>` combines `RunActionOptions<NoInfer<TData>>` with the existing `SectionActionsProps<TData>` fields except `actions`.
- `composeSectionActions<TData>(actions?: SectionActionMap<TData>, runAction?: RunActionOptions<TData>): SectionActionMap<TData> | undefined`. Preserve static keys and use a free key for the selected action.
- All `ConfigurationSection` adapters accept `runAction?: RunActionOptions<NoInfer<TData>>` and export `RunAction`, `RunActionOptions`, and `RunActionProps` from their roots. Angular uses `<dcmsdk-run-action>` with `[lastRun]` and `[selectAction]` inputs.

- [x] Add failing checks. Core composition passes `null` on empty history, gives the same snapshot to the selector, retains a colliding `runAction` static key, and adds at most one selected action. Native tests render a static `Inspect` alongside `Install`, replace `Install` with `Tear down` on a run change, invoke the selected action with the latest typed data, and cover standalone rendering. In React, assert that clicking a deferred selected action disables `Inspect` until it settles, and that section loading and read-only rules also apply. Fixtures accept a selector returning an action for the section's data type and reject one requiring incompatible data. Update the component export assertions.
- [x] Run `npm run compile` and the configuration tests, or the four type-fixture scripts once their compiled imports exist. Confirm the new expectations fail for the missing contract or component.
- [x] Implement and export the shared contract, then wire each section and standalone adapter through the existing `SectionActions` renderer. In a section, keep one action runner for both kinds of buttons and keep that instance mounted across selection changes whenever an action source and section data are present. Forward section data, `coreActions`, `readOnly`, and `loading` as the existing actions do.
- [x] Run `npm run typecheck && npm test`. Confirm the positive and negative fixture suites and all native configuration tests pass.
- [x] Commit the run action contract, adapters, and tests together.

## Task 2 — Queue-aware live event source

**Files**

- New `packages/core/src/run-events.ts` and `test/run-events.test.mjs`.
- Update `packages/core/src/index.ts` and `test/package-exports.test.mjs`.

**Interfaces**

- `createRunEventSource(lookupRun: (runId: string) => Promise<Pick<RunSummary, "id" | "sub_queue">>): RunEventSource`.
- `RunEventSource` exposes `receive(event: Events.InterfaceEvent): Promise<void>`, `getLatestEvent(queue?: string): Events.RunEventData | undefined`, and `subscribe(queue: string | undefined, onChange: () => void): () => void`. The subscription notifies on an attributed run start or an accepted structured update for that queue. Its return value removes the listener.
- `LatestRunEventProps` has `source: RunEventSource`, `queue?: string`, and `className?: string`. `formatRunEvent(event: Events.RunEventData): string` supplies shared display text.

- [x] Add `node:test` cases for an empty source, `run-start` notification without display, log exclusion, exact `main` and default separation, one lookup for concurrent updates to one run, late lookup completion across different runs, duplicate and older sequence suppression, missing sequence delivery, lookup failure followed by retry, mismatched lookup ID, unsubscribe, and independent source instances. Assert the provided event message and phase fallback are preserved.
- [x] Run `node --test test/run-events.test.mjs` and confirm the missing source fails the new tests.
- [x] Resolve the run ID from `data.id` or `data.payload.run_id`. Use the authoritative lookup to associate the event with a queue. Deduplicate in-flight lookups and cache successful queue associations. Drop failed or mismatched results without rejecting the wire callback and let another notification retry. Track receipt order across lookups and the greatest observed sequence per run. For events with no sequence, use receipt order. Retain one received event per queue. Use the message when nonblank, then phase and known status where available, then `Run event received`.
- [x] Run `npm run compile -w @ezenki/deploy-commander-manager-sdk-core && node --test test/run-events.test.mjs` and confirm all source cases pass.
- [x] Commit the core event source and tests.

## Task 3 — Latest event adapters

**Files**

- Add `packages/react/src/LatestRunEvent.tsx`, `packages/vue/src/LatestRunEvent.vue`, `packages/svelte/src/LatestRunEvent.svelte`, and `packages/angular/src/latest-run-event.component.ts`.
- Update `packages/{react,vue,svelte,angular}/src/index.ts`, `styles/configuration.css` if the existing status class does not suffice, and `test/package-exports.test.mjs`.
- Extend `test/{react,vue}-configuration.test.mjs`, `packages/svelte/tests/configuration.test.ts`, and `packages/angular/tests/{configuration.test.mjs,section-host.component.ts}`.

**Interfaces**

- All four package roots expose `LatestRunEvent` and `LatestRunEventProps`. Angular uses `<dcmsdk-latest-run-event>` with `[source]` and optional `[queue]`.

- [x] Add native tests that start with no status element, deliver `Ready` to the default queue, switch to a named queue with its own event, replace the source with an empty one, and verify old subscriptions are detached on source change and unmount. Update package export assertions.
- [x] Compile and run the affected configuration tests to confirm the missing component fails the new expectations.
- [x] Render `formatRunEvent(source.getLatestEvent(queue))` in a polite status element only when a snapshot exists. Use each framework's subscription lifecycle. Always read the current source and queue's snapshot when rendering and clean up the previous subscription when either input changes. Keep wire creation outside the components.
- [x] Run `npm test` and confirm all four adapters pass their native tests and export checks.
- [x] Commit the event components and tests.

## Task 4 — Dumb Cache integration

**Files**

- Update `examples/managers/shared/ManagerInterfaceRoot.tsx`, `examples/managers/dumb-cache/src/main.tsx`, and `examples/managers/dumb-cache/src/manager-interface.test.tsx`.
- Add `examples/managers/dumb-cache/src/CacheDeploymentSection.tsx`, `examples/managers/dumb-cache/src/run-state.ts`, and `examples/managers/dumb-cache/src/cache-deployment.test.tsx`.
- Update `README.md` with the shared component composition, wire callback, and formatter commands.

**Interfaces**

- The shared root renders `children(wire: Wire, events: RunEventSource)` and forwards installer events from the `createWire` callback. Bind an authorized checked `getRun` lookup to each wire. Keep the existing `wire.end()` cleanup and one-argument children usable.
- `readCacheLastRun(wire: Wire): Promise<RunSummary | null>` reads checked `getRuns` pages with `sort: "-created_at"`, advancing by returned item count. `selectCacheRunAction(lastRun: RunSummary | null, startRun: (config: StartRunConfig) => Promise<void>): SectionAction<Record<string, never>> | null` uses the published status constants and the existing deployment inputs.
- `CacheDeploymentSection` takes `{ wire: Wire; events: RunEventSource }` and renders `ConfigurationSection` with the built-in `runAction` and `LatestRunEvent` for the default queue.

- [x] Add recording-wire tests for complete installation and teardown transitions, including both active and both failed actions, unknown action or status, initial read failure, and exact setup/teardown requests on click only. Mock a shorter first page of named-queue runs and assert the next page is scanned for the default run. Test an accepted start followed by a stale read, an event for another queue, and a missed terminal event recovered by polling. Verify the event body stays hidden until listener delivery and survives a history refresh. Extend the root test to exercise the wire event callback and disposal. Keep existing called-mode coverage passing.
- [x] Run `npm test --workspace=@ezenki/dumb-cache-manager` and confirm the integration tests fail on the missing behavior.
- [x] Bind the source to the shared wire and mount the deployment section only from Dumb Cache's standalone branch. Reject nonprogressing and mismatched pages. Reconcile state on mount and default-queue notifications and poll every 2 seconds while active or waiting for history to observe an accepted start. Discard stale request results on a newer refresh, accepted start, or unmount. Keep the submitted action disabled from acceptance until its checked run appears. When latest history is still stale, look up the accepted run by ID through the checked caller. Use only authoritative run summaries for terminal transitions. Surface history and action errors through existing section status presentation.
- [x] Run `npm run build:examples && npm run test:examples` and verify both example managers compile and pass tests. Confirm only Dumb Cache takes on the run-selection policy.
- [x] Commit the integration and usage documentation.

## Task 5 — Prettier and final verification

**Files**

- Root `package.json`, `package-lock.json`, `.prettierrc.json`, and `.prettierignore`.
- Supported tracked files under `packages/`, `examples/managers/` and `styles/`, including both managers and `examples/managers/shared`.

- [x] Add Prettier and `prettier-plugin-svelte` as root development dependencies. Configure Svelte support, double quotes, and semicolons to match the existing TypeScript convention. Add `format` and `format:check` scripts over `packages examples/managers styles`. Ignore generated `dist`, `test-dist`, `.svelte-kit`, dependency directories, and lockfiles. Retain the lockfile changes required for the formatter dependencies.
- [x] Run `npm run format:check` before applying the formatter and confirm it identifies existing differences in the SDK and reference managers. The initial check found parser and existing formatting issues, which were fixed before the final format pass.
- [x] Run `npm run format` and inspect the diff to confirm generated files and unrelated example applications are excluded. Formatter and formatting changes were committed separately in `b28a0b0`, `5c9a731`, and `edd365f`.
- [x] Use Node 22.12+ on Node 22 or Node 24+. Run `npm ci`, `npm run build`, `npm run format:check`, and `git diff --check`. All commands passed. Generated outputs remain ignored by the formatter.
- [x] Compare the complete diff with the approved design and all tasks. Verify the button table, both placement APIs, queue event behavior, and both example managers' formatting. The build, formatter check, and diff check pass; live Deploy Commander behavior was not exercised. No worktree was used.
