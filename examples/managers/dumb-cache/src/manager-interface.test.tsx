// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  Events,
  RPCResponse,
  Wire,
  WireSend,
} from "@ezenki/deploy-commander-installer-interface";
import { ManagerInterfaceRoot } from "../../shared/ManagerInterfaceRoot.js";

afterEach(cleanup);

describe("reference manager interface startup", () => {
  it("shows the normal-open instruction without creating an RPC wire", () => {
    const makeWire = vi.fn();
    render(
      <ManagerInterfaceRoot isEmbedded={false} makeWire={makeWire}>
        {() => <p>Manager content</p>}
      </ManagerInterfaceRoot>,
    );
    expect(
      screen.getByText(
        "Open this manager inside Deploy Commander to continue.",
      ),
    ).toBeTruthy();
    expect(makeWire).not.toHaveBeenCalled();
  });

  it("creates an embedded wire that returns a structured error for unsupported calls", async () => {
    let handleRequest: ((call: WireSend) => Promise<RPCResponse>) | undefined;
    const wire = { end: vi.fn() } as unknown as Wire;
    const makeWire = vi.fn(
      (handler: (call: WireSend) => Promise<RPCResponse>) => {
        handleRequest = handler;
        return wire;
      },
    );
    render(
      <ManagerInterfaceRoot isEmbedded makeWire={makeWire}>
        {() => <p>Manager content</p>}
      </ManagerInterfaceRoot>,
    );

    expect(screen.getByText("Manager content")).toBeTruthy();
    await expect(
      handleRequest?.({
        type: "rpc.send",
        wireId: "test",
        request: "unknown",
      } as WireSend),
    ).resolves.toEqual({
      ok: false,
      error: { message: "Unsupported request: unknown" },
    });
  });

  it("ends the wire when the React manager interface unmounts", () => {
    const wire = { end: vi.fn() } as unknown as Wire;
    const { unmount } = render(
      <ManagerInterfaceRoot isEmbedded makeWire={() => wire}>
        {() => <p>Manager content</p>}
      </ManagerInterfaceRoot>,
    );
    unmount();
    expect(wire.end).toHaveBeenCalledTimes(1);
  });

  it("forwards wire events through a checked run lookup and disposes the wire", async () => {
    let handleEvent: ((event: Events.InterfaceEvent) => void) | undefined;
    let source:
      | import("@ezenki/deploy-commander-manager-sdk-core").RunEventSource
      | undefined;
    const wire = {
      end: vi.fn(),
      sendRPC: vi.fn(
        async (call: { request: string; payload: { run_id: string } }) => ({
          ok: true,
          result: {
            run: {
              id: call.payload.run_id,
              action: "setup",
              status: 2,
              initiator_type: "manager",
              queued_at: "2026-01-01T00:00:00.000Z",
              created_at: "2026-01-01T00:00:00.000Z",
              updated_at: "2026-01-01T00:00:00.000Z",
              sub_queue: undefined,
            },
            config: null,
          },
        }),
      ),
    } as unknown as Wire;
    const makeWire = vi.fn(
      (
        _handler: (call: WireSend) => Promise<RPCResponse>,
        onEvent?: (event: Events.InterfaceEvent) => void,
      ) => {
        handleEvent = onEvent;
        return wire;
      },
    );
    const view = render(
      <ManagerInterfaceRoot isEmbedded makeWire={makeWire}>
        {(_wire, events) => {
          source = events;
          return <p>Connected</p>;
        }}
      </ManagerInterfaceRoot>,
    );
    handleEvent?.({
      type: "event",
      eventType: "run-update",
      data: {
        type: "event",
        payload: { run_id: "event-run", message: "Ready" },
      },
    });
    await waitFor(() =>
      expect(source?.getLatestEvent()?.message).toBe("Ready"),
    );
    expect(wire.sendRPC).toHaveBeenCalledWith({
      request: "getRun",
      payload: { run_id: "event-run" },
    });
    view.unmount();
    expect(wire.end).toHaveBeenCalledTimes(1);
  });
});
