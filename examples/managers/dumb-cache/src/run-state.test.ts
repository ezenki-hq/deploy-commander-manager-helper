import { describe, expect, it, vi } from "vitest";
import {
  STATUS_DONE,
  STATUS_FAILED,
  STATUS_QUEUED,
  STATUS_RUNNING,
} from "@ezenki/deploy-commander-installer-interface";
import type { RunSummary } from "@ezenki/deploy-commander-manager-sdk-core";
import {
  readCacheLastRun,
  readCacheRunById,
  selectCacheRunAction,
} from "./run-state.js";

const run = (action: string, status: number, sub_queue?: string, id = "run") =>
  ({
    id,
    action,
    status,
    sub_queue,
    initiator_type: "manager",
    queued_at: "2026-01-01T00:00:00.000Z",
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  }) as RunSummary;

describe("cache run action selection", () => {
  it("selects exactly one action for empty, successful and failed history", () => {
    const start = vi.fn(async () => {});
    expect(selectCacheRunAction(null, start)?.label).toBe("Install");
    expect(selectCacheRunAction(run("setup", STATUS_DONE), start)?.label).toBe(
      "Tear down",
    );
    expect(
      selectCacheRunAction(run("teardown", STATUS_DONE), start)?.label,
    ).toBe("Install");
    expect(
      selectCacheRunAction(run("setup", STATUS_FAILED), start)?.label,
    ).toBe("Install");
    expect(
      selectCacheRunAction(run("teardown", STATUS_FAILED), start)?.label,
    ).toBe("Tear down");
  });
  it("disables the matching active action and hides unknown states", () => {
    const start = vi.fn(async () => {});
    expect(
      selectCacheRunAction(run("setup", STATUS_QUEUED), start)?.disabled,
    ).toBe(true);
    expect(
      selectCacheRunAction(run("teardown", STATUS_RUNNING), start)?.disabled,
    ).toBe(true);
    expect(selectCacheRunAction(run("other", STATUS_DONE), start)).toBeNull();
    expect(
      selectCacheRunAction(run("setup", STATUS_DONE), start),
    ).not.toBeNull();
    expect(selectCacheRunAction(run("other", STATUS_QUEUED), start)).toBeNull();
    expect(selectCacheRunAction(run("setup", 999), start)).toBeNull();
  });
  it("sends the existing setup and teardown requests only when the chosen action runs", async () => {
    const start = vi.fn(async () => ({ id: "started" }));
    const install = selectCacheRunAction(null, start)!;
    const teardown = selectCacheRunAction(run("setup", STATUS_DONE), start)!;
    expect(start).not.toHaveBeenCalled();
    await install.execute({ data: {}, coreActions: undefined });
    await teardown.execute({ data: {}, coreActions: undefined });
    expect(start).toHaveBeenNthCalledWith(1, {
      action: "setup",
      metadata: {
        services: {
          "dumb-cache": {
            image: "ezenki/dumb-cache:latest",
            aliases: ["dumb-cache"],
            resources: [
              {
                resource_type: "dumb-cache",
                name: "dumb-cache",
                metadata: { url: "http://dumb-cache:8080" },
              },
            ],
          },
        },
      },
    });
    expect(start).toHaveBeenNthCalledWith(2, { action: "teardown" });
  });
  it("scans short pages until it finds the newest default-queue run", async () => {
    const pages = [
      {
        items: [run("setup", STATUS_DONE, "release", "named-1")],
        limit: 50,
        offset: 0,
        total: 2,
      },
      {
        items: [run("setup", STATUS_DONE, undefined, "default-2")],
        limit: 50,
        offset: 1,
        total: 2,
      },
    ];
    const sendRPC = vi.fn(
      async (call: { request: string; payload: { offset: number } }) => {
        expect(call.request).toBe("getRuns");
        return { ok: true, result: pages[call.payload.offset] };
      },
    );
    await expect(readCacheLastRun({ sendRPC } as never)).resolves.toMatchObject(
      { id: "default-2" },
    );
    expect(sendRPC).toHaveBeenCalledTimes(2);
    expect(sendRPC.mock.calls.map(([call]) => call.payload)).toEqual([
      { sort: "-created_at", limit: 50, offset: 0 },
      { sort: "-created_at", limit: 50, offset: 1 },
    ]);
  });
  it("rejects a nonprogressing run-history page", async () => {
    const sendRPC = vi.fn(async () => ({
      ok: true,
      result: { items: [], limit: 50, offset: 0, total: 1 },
    }));
    await expect(readCacheLastRun({ sendRPC } as never)).rejects.toThrow(
      "Run history stopped before its reported total",
    );
  });
  it("checks an accepted run by ID before reconciling stale history", async () => {
    const sendRPC = vi.fn(
      async (call: { request: string; payload: { run_id: string } }) => {
        expect(call.request).toBe("getRun");
        return {
          ok: true,
          result: {
            run: run("setup", STATUS_RUNNING, undefined, call.payload.run_id),
            config: null,
          },
        };
      },
    );
    await expect(
      readCacheRunById({ sendRPC } as never, "accepted"),
    ).resolves.toMatchObject({ id: "accepted", status: STATUS_RUNNING });
    expect(sendRPC).toHaveBeenCalledWith({
      request: "getRun",
      payload: { run_id: "accepted" },
    });
  });
  it("rejects a checked accepted run from a named queue", async () => {
    const sendRPC = vi.fn(async () => ({
      ok: true,
      result: {
        run: {
          ...run("setup", STATUS_RUNNING, "main", "accepted"),
          sub_queue: "main",
        },
        config: null,
      },
    }));
    await expect(
      readCacheRunById({ sendRPC } as never, "accepted"),
    ).rejects.toThrow("Run lookup returned a different queue");
  });
  it("rejects a checked accepted run with a different ID", async () => {
    const sendRPC = vi.fn(async () => ({
      ok: true,
      result: {
        run: run("setup", STATUS_RUNNING, undefined, "other"),
        config: null,
      },
    }));
    await expect(
      readCacheRunById({ sendRPC } as never, "accepted"),
    ).rejects.toThrow("Run lookup returned a different ID");
  });
});
