// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  STATUS_QUEUED,
  STATUS_DONE,
  type RPCResponse,
  type Wire,
} from "@ezenki/deploy-commander-installer-interface";
import type {
  RunEventSource,
  RunEventSnapshot,
} from "@ezenki/deploy-commander-manager-sdk-core";
import { CacheDeploymentSection } from "./CacheDeploymentSection.js";

afterEach(cleanup);

function createEventSource() {
  const latest = new Map<string | undefined, RunEventSnapshot>();
  const listeners = new Map<string | undefined, Set<() => void>>();
  const source: RunEventSource = {
    async receive() {},
    getLatestEvent: (queue) => latest.get(queue),
    subscribe(queue, callback) {
      const set = listeners.get(queue) ?? new Set();
      set.add(callback);
      listeners.set(queue, set);
      return () => set.delete(callback);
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

const run = (id: string) => ({
  id,
  action: "setup",
  status: STATUS_QUEUED,
  initiator_type: "manager",
  queued_at: "2026-01-01T00:00:00.000Z",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
});

describe("CacheDeploymentSection", () => {
  it("starts the existing setup request only on click and keeps a stale history response locked", async () => {
    let historyReads = 0;
    const sendRPC = vi.fn(
      async (call: { request: string; payload: { run_id?: string } }) => {
        if (call.request === "getRuns") {
          historyReads++;
          return {
            ok: true,
            result: { items: [], limit: 50, offset: 0, total: 0 },
          };
        }
        if (call.request === "start")
          return { ok: true, result: { id: "accepted" } };
        if (call.request === "getRun")
          return {
            ok: true,
            result: { run: run(call.payload.run_id!), config: null },
          };
        throw new Error(`Unexpected request ${call.request}`);
      },
    );
    const wire = { sendRPC } as unknown as Wire;
    const events = createEventSource();
    render(<CacheDeploymentSection wire={wire} events={events.source} />);
    const install = await screen.findByRole("button", { name: "Install" });
    expect(sendRPC).not.toHaveBeenCalledWith(
      expect.objectContaining({ request: "start" }),
    );

    fireEvent.click(install);
    await waitFor(() =>
      expect(sendRPC).toHaveBeenCalledWith(
        expect.objectContaining({
          request: "start",
          payload: expect.objectContaining({ action: "setup" }),
        }),
      ),
    );
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "Install" }) as HTMLButtonElement)
          .disabled,
      ).toBe(true),
    );
    expect(historyReads).toBeGreaterThanOrEqual(2);
    expect(sendRPC).toHaveBeenCalledWith({
      request: "getRun",
      payload: { run_id: "accepted" },
    });
  });

  it("keeps a checked accepted run selected while history remains stale", async () => {
    let history: ReturnType<typeof run>[] = [];
    const sendRPC = vi.fn(
      async (call: { request: string; payload?: { run_id?: string } }) => {
        if (call.request === "getRuns")
          return {
            ok: true,
            result: {
              items: history,
              limit: 50,
              offset: 0,
              total: history.length,
            },
          };
        if (call.request === "start") {
          history = [
            { ...run("older"), action: "teardown", status: STATUS_DONE },
          ];
          return { ok: true, result: { id: "accepted" } };
        }
        if (call.request === "getRun")
          return {
            ok: true,
            result: { run: run(call.payload!.run_id!), config: null },
          };
        throw new Error(`Unexpected request ${call.request}`);
      },
    );
    const events = createEventSource();
    render(
      <CacheDeploymentSection
        wire={{ sendRPC } as unknown as Wire}
        events={events.source}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Install" }));
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: "Install" })
          .hasAttribute("disabled"),
      ).toBe(true),
    );
    events.emit(undefined, { run_id: "accepted", message: "Still running" });
    await waitFor(() =>
      expect(sendRPC).toHaveBeenCalledWith({
        request: "getRun",
        payload: { run_id: "accepted" },
      }),
    );
    expect(
      (screen.getByRole("button", { name: "Install" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(screen.queryByRole("button", { name: "Tear down" })).toBeNull();
  });

  it("shows listener events only for the default queue and keeps them across history refreshes", async () => {
    const sendRPC = vi.fn(async (call: { request: string }) => {
      if (call.request === "getRuns")
        return {
          ok: true,
          result: { items: [], limit: 50, offset: 0, total: 0 },
        };
      return { ok: true, result: { id: "unused" } } as RPCResponse;
    });
    const events = createEventSource();
    render(
      <CacheDeploymentSection
        wire={{ sendRPC } as unknown as Wire}
        events={events.source}
      />,
    );
    await screen.findByRole("button", { name: "Install" });
    expect(screen.queryByRole("status")).toBeNull();
    events.emit("named", { run_id: "named", message: "Named event" });
    expect(screen.queryByRole("status")).toBeNull();
    events.emit(undefined, { run_id: "default", message: "Default event" });
    expect((await screen.findByRole("status")).textContent).toContain(
      "Default event",
    );
    await waitFor(() => expect(sendRPC).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("status").textContent).toContain("Default event");
  });

  it("surfaces initial history failures without exposing an action", async () => {
    const sendRPC = vi.fn(async () => ({
      ok: false,
      error: { message: "History unavailable" },
    }));
    const events = createEventSource();
    render(
      <CacheDeploymentSection
        wire={{ sendRPC } as unknown as Wire}
        events={events.source}
      />,
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
      "History unavailable",
    );
    expect(screen.queryByRole("button", { name: "Install" })).toBeNull();
  });

  it("does not apply an older history request after a newer refresh", async () => {
    let finishOld!: (response: { ok: true; result: unknown }) => void;
    let reads = 0;
    const sendRPC = vi.fn((call: { request: string }) => {
      if (call.request !== "getRuns")
        return Promise.resolve({ ok: true, result: { id: "unused" } });
      reads++;
      if (reads === 1)
        return new Promise<{ ok: true; result: unknown }>((resolve) => {
          finishOld = resolve;
        });
      return Promise.resolve({
        ok: true,
        result: {
          items: [{ ...run("newest"), status: 2 }],
          limit: 50,
          offset: 0,
          total: 1,
        },
      });
    });
    const events = createEventSource();
    render(
      <CacheDeploymentSection
        wire={{ sendRPC } as unknown as Wire}
        events={events.source}
      />,
    );
    events.emit(undefined, { run_id: "newest", message: "Refresh" });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Tear down" })).toBeTruthy(),
    );
    finishOld({
      ok: true,
      result: {
        items: [
          {
            ...run("older"),
            action: "teardown",
            status: 2,
          },
        ],
        limit: 50,
        offset: 0,
        total: 1,
      },
    });
    await Promise.resolve();
    expect(screen.getByRole("button", { name: "Tear down" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Install" })).toBeNull();
  });

  it("recovers a missed terminal event by polling while the run is active", async () => {
    vi.useFakeTimers();
    let view: ReturnType<typeof render> | undefined;
    try {
      let reads = 0;
      const sendRPC = vi.fn(async (call: { request: string }) => {
        if (call.request !== "getRuns")
          return { ok: true, result: { id: "unused" } };
        reads++;
        return {
          ok: true,
          result: {
            items: [
              reads === 1
                ? run("active")
                : {
                    ...run("finished"),
                    status: 2,
                  },
            ],
            limit: 50,
            offset: 0,
            total: 1,
          },
        };
      });
      const events = createEventSource();
      view = render(
        <CacheDeploymentSection
          wire={{ sendRPC } as unknown as Wire}
          events={events.source}
        />,
      );
      await React.act(async () => {
        await Promise.resolve();
      });
      expect(screen.getByRole("button", { name: "Install" })).toBeTruthy();
      await React.act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(screen.getByRole("button", { name: "Tear down" })).toBeTruthy();
      expect(reads).toBeGreaterThanOrEqual(2);
    } finally {
      view?.unmount();
      vi.useRealTimers();
    }
  });
});
