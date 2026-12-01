# Dumb Cache Connection Metadata and Selection Implementation Plan

> Use `superpowers:executing-plans` in Luna. Check off each step as it passes and continue through full verification.

## Design

Setter reads `config.metadata.url`, but the reported live connection has its URL at `config.metadata.metadata.url`. The owner already prepares `{ url }`. The core action puts another `metadata` object around it, and the installer-interface sends that entire value as the RPC `config`. The [manager interface guide](../../integrations/MANAGER_INTERFACE_GUIDE.md#create-a-connection) passes application metadata directly as that argument.

Correct the write in core and accept the known legacy shape in Setter. Use the exact cache URL in both forms. If both are present, treat the flat `url` as authoritative, including when it is invalid. Accept at most one legacy wrapper. Preserve the owner RPC boundary and let the runner resolve the network from the resource and connection IDs. Existing records work without a migration or a replacement connection.

Add `autoSelectSingleConnection?: boolean` to the shared `ConnectionSection` options and enable it in Setter. The controller can make the decision from the authorized rows it already reads for the current resource. A second read in Setter could disagree with the picker, and making the behavior the SDK default would change existing callers. The option defaults to off.

When the active resource finishes loading exactly one connection and selection is empty, select it through the normal callback path. Never displace existing selections or auto select multiple rows. Track the automatic selection per resource for the lifetime of the mounted picker. A manual removal leaves the connection deselected across rerenders, subsequent reads, and revisits to that resource until the user manually selects again or opens a new picker. Keep manual removal and selection available. Selection alone does not create a connection or start a run.

## Task 1 — Fix the connection metadata round trip

- [x] Add tests in `test/core-actions.test.mjs` and `test/connection-provider.test.mjs` for the documented create payload. Assert that `payload.config` equals the application metadata directly, with the trusted consumer ID, resource ID, external flag, and labels still sent in their existing RPC fields. In the provider fixture, model the service storing `payload.config` as the returned `config.metadata` to catch a second wrapper.
- [x] Add Setter cases in `examples/managers/dumb-cache-setter/src/deployment.test.ts` for both a flat URL and the reported `metadata: { metadata: { url: "http://dumb-cache:8080" } }` shape within connection detail `config`. Both start setup with the same resource ID, connection ID, cache URL, and selected port. A wrong or malformed nested URL and an invalid flat URL with a valid nested URL still fail with the existing URL alert and issue no start.
- [x] Compile the SDK and run the focused core, provider, and Setter tests. Confirm the flat create payload and legacy read assertions fail for the current code.
- [x] In `packages/core/src/actions.ts`, pass `config.metadata` directly to `caller.createConnection` as its first argument. In Setter's `deployment.ts`, recognize the flat and exact legacy nested forms with object and URL checks, keeping the existing specific diagnostics. Rerun the focused tests.

## Task 2 — Select a lone connection by default and honor removal

- [x] Add tests in `test/connection-selection.test.mjs` for one row, zero rows, multiple rows, an explicit selection, an omitted option, stale responses, and an explicit removal followed by a resource reload or revisit. Cover controlled `onDataChange`, local selection, and manual reselection. Assert that automatic selection notifies the host only once and never starts a connection create operation.
- [x] Extend `examples/managers/dumb-cache-setter/src/manager.test.tsx`. Verify an existing lone connection appears as selected without a click, **Remove** leaves it deselected after an unrelated port edit or run event, and it can be selected manually again. Verify **Install Setter** can use an automatically selected connection with the reported nested metadata. Update existing tests that click **Select** in a one row fixture to wait for selection, or use a fixture with multiple rows to exercise explicit picking. Preserve the test for the specific URL alert and the no-connection teardown case.
- [x] Run the focused selection and Setter tests and observe the missing automatic selection behavior.
- [x] Add the opt-in flag in `packages/core/src/connections/types.ts` and implement it in `selection.ts` after a successful current-generation row load. Gate it on current selection, capacity, and resource-specific selection and removal state. Use the existing `select`/`update` path. Wire the option to React, Vue, Svelte, and Angular through their existing configure paths in their `ConnectionSection` components, and enable it only for the Setter example. Add the option and its reset behavior to the connection section documentation in `README.md`. Rerun the focused tests.

## Task 3 — Verify the full change

- [x] Preserve the existing workspace changes. Run `npm ci`, `npm run build`, `npm run format:check`, and `git diff --check`. Compare the final diff against both requested behaviors and report any live Deploy Commander verification separately from recording-wire tests.
