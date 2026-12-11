import assert from "node:assert/strict";
import test from "node:test";
import { createExtensionActions } from "../packages/core/dist/index.js";

function scriptedWire(respond) {
  const calls = [];
  return { calls, sendRPC: async (call) => { calls.push(call); return respond(call); } };
}

test("dispatches discovery with filters through the stable Wire contract", async () => {
  const wire = scriptedWire(() => ({ ok: true, result: { items: [], limit: 20, offset: 0, total: 0 } }));
  await createExtensionActions(wire).getExtensions({ kind: "cache", labels: { region: "west" }, limit: 20 });
  assert.deepEqual(wire.calls, [{ request: "getExtensions", payload: { kind: "cache", labels: { region: "west" }, limit: 20 } }]);
});

test("sends target metadata without allowing a caller identity field", async () => {
  const wire = scriptedWire(() => ({ ok: true, result: { status: 200, content_type: "application/json", body_base64: "e30=" } }));
  await createExtensionActions(wire).callExtension("manager-b", { action: "refresh" });
  assert.deepEqual(wire.calls, [{ request: "callExtension", payload: { manager_id: "manager-b", metadata: { action: "refresh" } } }]);
});

test("rejects a blank target and preserves structured RPC errors", async () => {
  const error = { status: 404, message: "extension not found" };
  const wire = scriptedWire(() => ({ ok: false, error }));
  const actions = createExtensionActions(wire);
  assert.throws(() => actions.getExtension(" "), /managerId is required/);
  await assert.rejects(actions.getExtension("manager-b"), (value) => value === error);
});
