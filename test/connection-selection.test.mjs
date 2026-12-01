import assert from "node:assert/strict";
import test from "node:test";
import { createConnectionSelectionController } from "../packages/core/dist/index.js";

const stamp = "2026-01-01T00:00:00.000Z";
const resource = (id) => ({ id, manager: "owner", name: id, type: "database", external: true, created_at: stamp, updated_at: stamp });
const connection = (id, resourceId = "r1") => ({ id, resource: resourceId, manager: "consumer", external: false, created_at: stamp, updated_at: stamp });
const tick = () => new Promise((resolve) => globalThis.setTimeout(resolve, 0));

test("selection controller defaults capacity to one and supports multiple IDs when explicitly allowed", async () => {
  const rows = [connection("c1"), connection("c2")];
  const actions = { async getResources() { return [resource("r1")]; }, async getConnections() { return rows; }, async getConnection(id) { return rows.find((row) => row.id === id); }, async requestConnection() { return { kind: "cancelled" }; }, async deleteConnection() {} };
  let state;
  const controller = createConnectionSelectionController(actions, (next) => { state = next; });
  controller.configure({ resource: { resourceId: "r1" }, initialData: { connectionIds: [] } });
  await tick();
  controller.select("c1"); controller.select("c2");
  assert.deepEqual(state.connectionIds, ["c1"]);
  controller.dispose();

  const multi = createConnectionSelectionController(actions, (next) => { state = next; });
  multi.configure({ resource: { resourceId: "r1" }, maxConnections: 2, initialData: { connectionIds: [] } });
  await tick();
  multi.select("c1"); multi.select("c2");
  assert.deepEqual(state.connectionIds, ["c1", "c2"]);
  assert.equal(state.canAdd, false);
  multi.dispose();
});

test("last resource query wins and dispose suppresses late state callbacks", async () => {
  const pending = [];
  const actions = { getResources(query) { return new Promise((resolve) => pending.push({ query, resolve })); }, async getConnections(id) { return [connection(`connection-${id}`, id)]; }, async getConnection(id) { return connection(id); }, async requestConnection() { return { kind: "cancelled" }; }, async deleteConnection() {} };
  const states = [];
  const changes = [];
  const controller = createConnectionSelectionController(actions, (next) => states.push(next));
  controller.configure({ resource: { filters: { type: "first" } }, autoSelectSingleConnection: true, initialData: { connectionIds: [] }, onSelectionChange: (ids) => changes.push(ids) });
  controller.configure({ resource: { filters: { type: "second" } }, autoSelectSingleConnection: true, initialData: { connectionIds: [] }, onSelectionChange: (ids) => changes.push(ids) });
  pending[1].resolve([resource("r2")]); await tick();
  pending[0].resolve([resource("r1")]); await tick();
  assert.equal(states.at(-1).resources[0].id, "r2");
  assert.deepEqual(changes, [["connection-r2"]]);
  assert.deepEqual(states.at(-1).connectionIds, ["connection-r2"]);
  const count = states.length;
  controller.dispose();
  await tick();
  assert.equal(states.length, count);
});

test("child completion respects controlled selection updates made while it is open", async () => {
  let finish;
  const rows = [connection("c1"), connection("c2")];
  const actions = { async getResources() { return [resource("r1")]; }, async getConnections() { return rows; }, async getConnection(id) { return rows.find((row) => row.id === id); }, requestConnection() { return new Promise((resolve) => { finish = resolve; }); }, async deleteConnection() {} };
  const changes = [];
  let state;
  const controller = createConnectionSelectionController(actions, (next) => { state = next; });
  controller.configure({ resource: { resourceId: "r1" }, maxConnections: 1, data: { connectionIds: [] }, onDataChange: (value) => changes.push(value), onSelectionChange: (ids) => changes.push(ids) });
  await tick();
  const operation = controller.create();
  controller.configure({ resource: { resourceId: "r1" }, maxConnections: 1, data: { connectionIds: ["c1"] }, onDataChange: (value) => changes.push(value), onSelectionChange: (ids) => changes.push(ids) });
  finish({ kind: "created", connection: connection("c2"), connections: rows });
  await operation;
  assert.deepEqual(state.connectionIds, ["c1"]);
  assert.match(state.notice, /capacity/);
  controller.dispose();
});

test("auto-selects only one unselected row when opted in", async () => {
  const resources = [resource("r1"), resource("r2"), resource("r3")];
  const rowsByResource = new Map([
    ["r1", [connection("only", "r1")]],
    ["r2", []],
    ["r3", [connection("first", "r3"), connection("second", "r3")]],
  ]);
  const changes = [];
  let requests = 0;
  let state;
  let selectedIds = [];
  let controller;
  const actions = {
    async getResources() { return resources; },
    async getConnections(id) { return rowsByResource.get(id); },
    async getConnection(id) { return connection(id); },
    async requestConnection() { requests++; return { kind: "cancelled" }; },
    async deleteConnection() {},
  };
  controller = createConnectionSelectionController(actions, (next) => { state = next; });
  const configure = () => controller.configure({
    resource: { filters: {} },
    autoSelectSingleConnection: true,
    data: { connectionIds: selectedIds },
    onDataChange(value) { changes.push(value); selectedIds = value.connectionIds; configure(); },
  });
  configure();
  await tick();
  assert.deepEqual(state.connectionIds, ["only"]);
  assert.deepEqual(changes, [{ connectionIds: ["only"] }]);
  assert.equal(requests, 0);

  controller.chooseResource("r2");
  await tick();
  assert.deepEqual(state.connectionIds, ["only"]);
  controller.chooseResource("r3");
  await tick();
  assert.deepEqual(state.connectionIds, ["only"]);
  controller.dispose();
});

test("auto-selection respects existing selection, opt-out, and explicit removal across revisits", async () => {
  const rowsByResource = new Map([
    ["r1", [connection("c1")]],
    ["r2", []],
  ]);
  const actions = {
    async getResources() { return [resource("r1"), resource("r2")]; },
    async getConnections(id) { return rowsByResource.get(id); },
    async getConnection(id) { return connection(id); },
    async requestConnection() { return { kind: "cancelled" }; },
    async deleteConnection() {},
  };
  let state;
  const controlled = createConnectionSelectionController(actions, (next) => { state = next; });
  controlled.configure({ resource: { resourceId: "r1" }, autoSelectSingleConnection: true, data: { connectionIds: ["c1"] }, onDataChange() {} });
  await tick();
  assert.deepEqual(state.connectionIds, ["c1"]);
  controlled.dispose();

  const local = createConnectionSelectionController(actions, (next) => { state = next; });
  local.configure({ resource: { resourceId: "r1" }, initialData: { connectionIds: [] } });
  await tick();
  assert.deepEqual(state.connectionIds, []);
  local.dispose();

  const autoLocal = createConnectionSelectionController(actions, (next) => { state = next; });
  autoLocal.configure({ resource: { resourceId: "r1" }, autoSelectSingleConnection: true, initialData: { connectionIds: [] } });
  await tick();
  assert.deepEqual(state.connectionIds, ["c1"]);
  autoLocal.remove("c1");
  assert.deepEqual(state.connectionIds, []);
  autoLocal.chooseResource("r2");
  await tick();
  autoLocal.chooseResource("r1");
  await tick();
  assert.deepEqual(state.connectionIds, []);
  autoLocal.select("c1");
  assert.deepEqual(state.connectionIds, ["c1"]);
  autoLocal.remove("c1");
  autoLocal.chooseResource("r2");
  await tick();
  autoLocal.chooseResource("r1");
  await tick();
  assert.deepEqual(state.connectionIds, []);
  autoLocal.dispose();
});
