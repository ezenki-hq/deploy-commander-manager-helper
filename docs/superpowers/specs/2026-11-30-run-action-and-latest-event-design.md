# Run-selected actions and latest queue events

## Goal

Dumb Cache shows one action for its current deployment state and displays the latest live event from its default queue. Managers can reuse both UI components in React, Vue, Svelte, and Angular. Prettier covers the core package, all four adapters, and both reference manager workspaces.

## Approaches

The selected approach offers a built-in `runAction` option on `ConfigurationSection` and a standalone `RunAction` component. The built-in option puts the selected button alongside the section's other actions and shares their execution state. Placing the standalone button in a section body solely through composition would require less public API surface and would leave layout and state coordination to each manager.

## Run action

The run action takes `lastRun: RunSummary | null` and `selectAction`, a function that receives the last run and returns a `SectionAction<TData>` or `null`. A confirmed empty history is represented by `null`. The standalone component also takes the section data and standard action options. A configuration section accepts the same run action definition through `runAction` and continues to accept its existing `actions` map. A manager can supply either or both.

Keep the selection contract and action composition in core. Adapters reuse their existing button rendering, execution state, and feedback. A section renders its static and selected actions together with shared pending state, disabled and read-only handling, and the current section data. Selecting an action has no side effects. The manager owns the selection policy.

## Latest queue event

`LatestRunEvent` takes a shared, subscribable run event source and an optional queue name. Omit the queue for the default queue. Match named queues by exact name. The source receives notifications from the existing installer-interface `createWire` event callback and resolves run IDs to queue identities through the documented checked `getRun` operation. Run starts can signal a history refresh. Structured run updates supply the displayed event. Log updates are excluded from the display.

The component renders nothing until its selected queue has a live event. It renders the event message when available, with available phase or status details as a fallback. Events are scoped to the wire instance. Keep the latest received event per queue and prevent duplicate or older updates from replacing it, including when run lookups finish out of order. Failed lookups leave the event unassigned and permit a later lookup for the same run. Each adapter detaches its subscription when the observed source changes or the component unmounts. Queue changes immediately select that queue's current event.

## Dumb Cache integration

Connect the shared reference manager startup to the wire's live event callback. On standalone open, read the latest run from the main queue through checked run history. The current API has no queue filter, so read newest-first pages and stop at the first run with no `sub_queue`. Refresh history on relevant live notifications and reconcile queued or running state until it becomes terminal. Updates from named queues must not select or unlock the default-queue action. Keep the button unavailable while the first history read is pending or fails. Preserve request and action error feedback. Reflect a successful start response immediately to prevent duplicate submissions while history catches up. Preserve the existing called-mode connection workflow.

| Last default-queue run | Displayed button |
| --- | --- |
| Confirmed empty history | Install |
| Successful setup | Tear down |
| Successful teardown | Install |
| Queued or running setup | Install, disabled |
| Queued or running teardown | Tear down, disabled |
| Failed setup | Install |
| Failed teardown | Tear down |

An unrecognized action or status withholds the button. Only an explicit click starts a run. Use the existing setup and teardown payloads and Deploy Commander state.

## Formatting and verification

Add root `format` and `format:check` scripts and a shared Prettier configuration with Svelte support. Format supported tracked files in `packages/*`, `examples/managers/*`, and the SDK styles. Exclude generated output, dependency directories, and lockfiles from formatter operations. Keep formatter dependencies and scripts at the workspace root. Dumb Cache Setter is included in formatting scope.

Verify the public exports and generic compatibility in all four adapters, standalone and section rendering, action exclusivity and gating, live event attribution and lifecycle, and the Dumb Cache transition table. Run `npm ci`, `npm run format:check`, and `npm run build` with a supported Node version.
