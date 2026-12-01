# Dumb Cache Setter Install Diagnostics Implementation Plan

> Use `superpowers:executing-plans` in Luna. Check off steps as they pass and continue through verification.

**Goal** — Tell the user exactly why Setter rejected an install, and allow the runner to resolve the Docker network.

**Design** — Keep the diagnostics in `installSetter`, where Setter reads and validates the selected connection. Throw a specific message at each failed check. The existing section alert displays it with the `Install Setter` label. Pass the authorized resource and connection IDs to the runner so it can look up the live network.

The [runner guide](../../integrations/DEPLOYMENT_RUNNER_IMPLEMENTATION_GUIDE.md#what-the-runner-handles) defines network resolution. The [interface guide](../../integrations/MANAGER_INTERFACE_GUIDE.md#get-one-connection) describes `config.platform_connection` as optional. This plan supersedes the frontend descriptor requirement in the original [reference manager design](../specs/2026-11-25-dumb-cache-reference-managers-design.md). The other option, adding a specific error for an omitted descriptor, would still block the runner from resolving it.

## Task 1 — Validate the connection and report specific failures

Modify `examples/managers/dumb-cache-setter/src/deployment.ts` and `examples/managers/dumb-cache-setter/src/deployment.test.ts`. Add an alert assertion to `examples/managers/dumb-cache-setter/src/manager.test.tsx`. Keep the existing `installSetter(wire, connectionId, hostPort): Promise<RunStarted>` interface.

| Failed check | Message |
| --- | --- |
| Connection ID in the response differs from the selected ID | Deploy Commander returned a different connection than the one selected. |
| Connection summary or configuration belongs to a different manager | Connection is not owned by this manager. |
| Linked resource is absent from Setter’s accessible resource list | The selected connection’s cache resource is missing or inaccessible. Select an available Dumb Cache resource. |
| Linked resource type or name is wrong | The linked resource must have both type and name set to dumb-cache. |
| Linked resource is external | The linked Dumb Cache resource is external. Select an internal resource. |
| Linked resource is owned by Setter | The linked cache resource is owned by Setter. Select a resource owned by the Dumb Cache manager. |
| Selected connection is external | The selected connection is external. Select an internal Dumb Cache connection. |
| Connection URL metadata is missing or different | The selected connection must specify http://dumb-cache:8080 as its cache URL. Create a connection through Dumb Cache. |

- [x] Add recording wire tests that vary one input per row and assert the specific error and absence of a `start` request. Cover a missing or non-object metadata value and an incorrect URL. Remove the platform descriptor from a valid fixture and assert that the exact setup payload still carries the resource UUID, connection UUID, cache URL, and submitted port. Cover an RPC error with the original message intact.
- [x] Add a manager test that selects a connection with invalid URL metadata, clicks **Install Setter**, and checks that the `Install Setter` alert shows the specific cause and no start request was recorded.
- [x] Compile the SDK if its generated outputs are absent, then run `npm test --workspace=@ezenki/dumb-cache-setter-manager`. Confirm the new assertions fail against the old diagnostics and descriptor requirement.
- [x] Split the preflight into ordered checks matching the table. Use the checked connection and resource reads already in use, keep the trusted manager ownership checks, and omit the redundant `isCacheResource` check from Setter after checking its individual conditions. Drop the `config.platform_connection` requirement. Keep underlying RPC error messages and avoid putting returned metadata or configuration in alerts. Continue to use `buildSetterInstall` and `createCoreActions(wire).startRun` for a valid connection.
- [x] Rerun the focused suite and format the changed source and tests with Prettier.

## Task 2 — Verify the complete change

- [x] Run `npm ci`, `npm run build`, `npm run format:check`, and `git diff --check`. Check the final diff against each row and confirm the successful request still sends IDs for runner resolution. Preserve existing workspace changes and report whether the live Deploy Commander path was exercised.
