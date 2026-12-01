// @vitest-environment jsdom
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  STATUS_DONE,
  STATUS_FAILED,
  STATUS_QUEUED,
  STATUS_RUNNING,
  type Wire,
} from "@ezenki/deploy-commander-installer-interface";
import type {
  RunEventSource,
  RunEventSnapshot,
} from "@ezenki/deploy-commander-manager-sdk-core";
import { DumbCacheSetterManager } from "./DumbCacheSetterManager.js";

afterEach(cleanup);

const resourceId = "11111111-1111-4111-8111-111111111111";
const connectionId = "22222222-2222-4222-8222-222222222222";
const cacheResource = {
  id: resourceId,
  manager: "cache-manager",
  name: "dumb-cache",
  type: "dumb-cache",
  external: false,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};
const cacheConnection = {
  id: connectionId,
  manager: "setter-manager",
  resource: resourceId,
  external: false,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};
const cacheConnectionConfig = {
  ...cacheConnection,
  metadata: { metadata: { url: "http://dumb-cache:8080" } },
  platform_connection: { network: "runner-resolved" },
};
const run = (action: string, status: number, id = "last-run") => ({
  id,
  action,
  status,
  initiator_type: "manager",
  queued_at: "2026-01-01T00:00:00.000Z",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
});

function createEvents() {
  const latest = new Map<string | undefined, RunEventSnapshot>();
  const listeners = new Map<string | undefined, Set<() => void>>();
  const source: RunEventSource = {
    async receive() {},
    getLatestEvent: (queue) => latest.get(queue),
    subscribe(queue, callback) {
      const callbacks = listeners.get(queue) ?? new Set();
      callbacks.add(callback);
      listeners.set(queue, callbacks);
      return () => callbacks.delete(callback);
    },
  };
  return {
    source,
    emit(queue: string | undefined, event: RunEventSnapshot) {
      latest.set(queue, event);
      listeners.get(queue)?.forEach((callback) => callback());
    },
  };
}

function createHarness(
  initialRuns: ReturnType<typeof run>[] = [],
  connectionConfig = cacheConnectionConfig,
) {
  let runs = initialRuns;
  const starts: Record<string, unknown>[] = [];
  const sendRPC = vi.fn(
    async (call: { request: string; payload?: Record<string, unknown> }) => {
      switch (call.request) {
        case "getRuns":
          return {
            ok: true,
            result: { items: runs, limit: 50, offset: 0, total: runs.length },
          };
        case "getRun":
          return {
            ok: true,
            result: {
              run: run("setup", STATUS_RUNNING, String(call.payload?.run_id)),
              config: null,
            },
          };
        case "getResources":
          return {
            ok: true,
            result: { items: [cacheResource], limit: 50, offset: 0, total: 1 },
          };
        case "getConnections":
          return {
            ok: true,
            result: {
              items: [cacheConnection],
              limit: 50,
              offset: 0,
              total: 1,
            },
          };
        case "getConnection":
          return {
            ok: true,
            result: {
              connection: cacheConnection,
              config: connectionConfig,
            },
          };
        case "getManager":
          return { ok: true, result: "setter-manager" };
        case "start": {
          const payload = call.payload ?? {};
          starts.push(payload);
          return {
            ok: true,
            result: {
              id: `accepted-${starts.length}`,
              queued_at: "now",
              status: STATUS_QUEUED,
            },
          };
        }
        default:
          throw new Error(`Unexpected RPC request ${call.request}`);
      }
    },
  );
  return {
    wire: { sendRPC } as unknown as Wire,
    sendRPC,
    starts,
    setRuns(next: ReturnType<typeof run>[]) {
      runs = next;
    },
  };
}

describe("Dumb Cache Setter manager", () => {
  it.each([
    ["empty history", [], "Install Setter", false],
    ["queued setup", [run("setup", STATUS_QUEUED)], "Install Setter", true],
    ["running setup", [run("setup", STATUS_RUNNING)], "Install Setter", true],
    ["completed setup", [run("setup", STATUS_DONE)], "Tear down", false],
    ["failed setup", [run("setup", STATUS_FAILED)], "Install Setter", false],
    ["queued teardown", [run("teardown", STATUS_QUEUED)], "Tear down", true],
    ["running teardown", [run("teardown", STATUS_RUNNING)], "Tear down", true],
    [
      "completed teardown",
      [run("teardown", STATUS_DONE)],
      "Install Setter",
      false,
    ],
    ["failed teardown", [run("teardown", STATUS_FAILED)], "Tear down", false],
    ["unknown action", [run("inspect", STATUS_DONE)], undefined, false],
    ["unknown status", [run("setup", 99)], undefined, false],
  ])(
    "selects the one action for %s",
    async (_name, history, label, disabled) => {
      const harness = createHarness(history as ReturnType<typeof run>[]);
      const events = createEvents();
      render(
        <DumbCacheSetterManager wire={harness.wire} events={events.source} />,
      );
      if (label) {
        const button = await screen.findByRole("button", {
          name: label as string,
        });
        expect((button as HTMLButtonElement).disabled).toBe(disabled);
        expect(
          screen.getAllByRole("button", {
            name: /^(Install Setter|Tear down)$/,
          }),
        ).toHaveLength(1);
      } else {
        await screen.findByLabelText("Local port");
        expect(
          screen.queryByRole("button", { name: "Install Setter" }),
        ).toBeNull();
        expect(screen.queryByRole("button", { name: "Tear down" })).toBeNull();
      }
      expect(harness.starts).toHaveLength(0);
    },
  );

  it("installs with the selected cache connection and the edited port", async () => {
    const harness = createHarness();
    const events = createEvents();
    render(
      <DumbCacheSetterManager wire={harness.wire} events={events.source} />,
    );
    await screen.findByRole("button", { name: `Remove ${connectionId}` });
    fireEvent.change(screen.getByLabelText("Local port"), {
      target: { value: "9090" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Install Setter" }));
    await waitFor(() => expect(harness.starts).toHaveLength(1));
    expect(harness.starts[0]).toMatchObject({
      action: "setup",
      metadata: {
        services: {
          "dumb-cache-setter": {
            bindings: [
              { container_port: 8080, host_port: 9090, host_ip: "127.0.0.1" },
            ],
            connections: [
              {
                type: "Connection",
                data: { resource: resourceId, connection: connectionId },
              },
            ],
          },
        },
      },
    });
  });

  it("shows the connection URL problem in the Install Setter alert", async () => {
    const harness = createHarness([], {
      ...cacheConnectionConfig,
      metadata: { metadata: { url: "http://wrong-cache:8080" } },
    });
    const events = createEvents();
    render(
      <DumbCacheSetterManager wire={harness.wire} events={events.source} />,
    );
    await screen.findByRole("button", { name: `Remove ${connectionId}` });
    fireEvent.click(screen.getByRole("button", { name: "Install Setter" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "must specify http://dumb-cache:8080 as its cache URL",
    );
    expect(harness.starts).toHaveLength(0);
  });

  it("keeps a removed connection deselected after edits and lets the user select it again", async () => {
    const harness = createHarness();
    const events = createEvents();
    render(
      <DumbCacheSetterManager wire={harness.wire} events={events.source} />,
    );
    fireEvent.click(
      await screen.findByRole("button", { name: `Remove ${connectionId}` }),
    );
    fireEvent.change(screen.getByLabelText("Local port"), {
      target: { value: "9090" },
    });
    events.emit(undefined, { run_id: "irrelevant", message: "refresh" });
    expect(
      await screen.findByRole("button", { name: `Select ${connectionId}` }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: `Remove ${connectionId}` }),
    ).toBeNull();
    expect(harness.starts).toHaveLength(0);
    fireEvent.click(
      screen.getByRole("button", { name: `Select ${connectionId}` }),
    );
    expect(
      await screen.findByRole("button", { name: `Remove ${connectionId}` }),
    ).toBeTruthy();
  });

  it("tears down without a selected connection and read-only activity never starts a run", async () => {
    const harness = createHarness([run("setup", STATUS_DONE)]);
    const events = createEvents();
    render(
      <DumbCacheSetterManager wire={harness.wire} events={events.source} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Tear down" }));
    await waitFor(() => expect(harness.starts).toHaveLength(1));
    expect(harness.starts[0]).toMatchObject({ action: "teardown" });
    expect(harness.sendRPC).not.toHaveBeenCalledWith(
      expect.objectContaining({ request: "getManager" }),
    );
  });

  it("shows only default queue events and preserves them after refresh", async () => {
    const harness = createHarness();
    const events = createEvents();
    render(
      <DumbCacheSetterManager wire={harness.wire} events={events.source} />,
    );
    await screen.findByRole("button", { name: "Install Setter" });
    expect(screen.queryByRole("status")).toBeNull();
    events.emit("main", { run_id: "named", message: "Named queue event" });
    expect(screen.queryByRole("status")).toBeNull();
    events.emit(undefined, {
      run_id: "default",
      message: "Default queue event",
    });
    expect((await screen.findByRole("status")).textContent).toContain(
      "Default queue event",
    );
    await waitFor(() =>
      expect(
        harness.sendRPC.mock.calls.filter(
          ([call]) => call.request === "getRuns",
        ).length,
      ).toBeGreaterThan(1),
    );
    expect(screen.getByRole("status").textContent).toContain(
      "Default queue event",
    );
    expect(harness.starts).toHaveLength(0);
  });
});
