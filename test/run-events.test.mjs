import assert from "node:assert/strict";
import test from "node:test";
import { createRunEventSource, formatRunEvent } from "../packages/core/dist/run-events.js";

const update = (runId, payload = {}) => ({
  eventType: "run-update",
  data: { type: "event", payload: { run_id: runId, ...payload } },
});

test("empty sources stay empty and format event fallbacks", () => {
  const source = createRunEventSource(async (id) => ({ id }));
  assert.equal(source.getLatestEvent(), undefined);
  assert.equal(formatRunEvent({ run_id: "run" }), "Run event received");
  assert.equal(formatRunEvent({ run_id: "run", phase: "starting" }), "starting");
  assert.equal(formatRunEvent({ run_id: "run", status: 3 }), "Run status 3");
  assert.equal(formatRunEvent({ run_id: "run", message: " Ready ", phase: "ignored" }), "Ready");
});

test("run-start notifies its queue without displaying an event; logs are ignored", async () => {
  const source = createRunEventSource(async (id) => ({ id }));
  let notifications = 0;
  source.subscribe(undefined, () => notifications++);
  await source.receive({ eventType: "run-start", data: { id: "run" } });
  await source.receive({ eventType: "run-update", data: { type: "log", payload: { run_id: "run" } } });
  await source.receive({ eventType: "unrelated", data: { payload: { run_id: "run" } } });
  assert.equal(notifications, 1);
  assert.equal(source.getLatestEvent(), undefined);
});

test("default and exact named queues stay separate and older sequence numbers are ignored", async () => {
  const source = createRunEventSource(async (id) => ({
    id,
    sub_queue: id === "named" ? "main" : undefined,
  }));
  await source.receive(update("named", { seq: 2, phase: "deploy" }));
  await source.receive(update("default", { seq: 1, message: "default" }));
  await source.receive(update("named", { seq: 1, message: "old" }));
  assert.equal(source.getLatestEvent("main")?.phase, "deploy");
  assert.equal(source.getLatestEvent()?.message, "default");
  assert.equal(source.getLatestEvent("release"), undefined);
});

test("concurrent updates for one run share the authoritative lookup", async () => {
  let finish;
  let lookups = 0;
  const source = createRunEventSource(() => {
    lookups++;
    return new Promise((resolve) => (finish = resolve));
  });
  const first = source.receive(update("run", { seq: 1, message: "first" }));
  const second = source.receive(update("run", { seq: 2, message: "second" }));
  assert.equal(lookups, 1);
  finish({ id: "run" });
  await Promise.all([first, second]);
  assert.equal(source.getLatestEvent()?.message, "second");
});

test("a late lookup from an older run cannot replace a newer queue event", async () => {
  let finishOld;
  const source = createRunEventSource((id) =>
    id === "old"
      ? new Promise((resolve) => (finishOld = resolve))
      : Promise.resolve({ id }),
  );
  const oldUpdate = source.receive(update("old", { message: "old" }));
  await source.receive(update("new", { message: "new" }));
  finishOld({ id: "old" });
  await oldUpdate;
  assert.equal(source.getLatestEvent()?.message, "new");
});

test("events without sequence numbers use arrival order", async () => {
  let finishOld;
  const source = createRunEventSource((id) =>
    id === "old"
      ? new Promise((resolve) => (finishOld = resolve))
      : Promise.resolve({ id }),
  );
  const oldUpdate = source.receive(update("old", { message: "old" }));
  await source.receive(update("new", { message: "new" }));
  finishOld({ id: "old" });
  await oldUpdate;
  assert.equal(source.getLatestEvent()?.message, "new");
});

test("lookup failures and mismatched IDs are dropped and can be retried", async () => {
  let attempts = 0;
  const source = createRunEventSource(async (id) => {
    attempts++;
    if (attempts === 1) throw new Error("offline");
    if (attempts === 2) return { id: "different" };
    return { id };
  });
  await source.receive(update("run", { message: "failed lookup" }));
  await source.receive(update("run", { message: "mismatched lookup" }));
  assert.equal(source.getLatestEvent(), undefined);
  await source.receive(update("run", { message: "recovered" }));
  assert.equal(attempts, 3);
  assert.equal(source.getLatestEvent()?.message, "recovered");
});

test("unsubscribe detaches listeners and sources keep independent state", async () => {
  const first = createRunEventSource(async (id) => ({ id }));
  const second = createRunEventSource(async (id) => ({ id }));
  let notifications = 0;
  const unsubscribe = first.subscribe(undefined, () => notifications++);
  unsubscribe();
  await first.receive(update("run", { message: "first" }));
  await second.receive(update("run", { message: "second" }));
  assert.equal(notifications, 0);
  assert.equal(first.getLatestEvent()?.message, "first");
  assert.equal(second.getLatestEvent()?.message, "second");
});
