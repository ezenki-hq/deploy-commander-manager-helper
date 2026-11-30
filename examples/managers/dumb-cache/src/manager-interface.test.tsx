// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RPCResponse, Wire, WireSend } from "@ezenki/deploy-commander-installer-interface";
import { ManagerInterfaceRoot } from "../../shared/ManagerInterfaceRoot.js";

afterEach(cleanup);

describe("reference manager interface startup", () => {
  it("shows the normal-open instruction without creating an RPC wire", () => {
    const makeWire = vi.fn();
    render(<ManagerInterfaceRoot isEmbedded={false} makeWire={makeWire}>{() => <p>Manager content</p>}</ManagerInterfaceRoot>);
    expect(screen.getByText("Open this manager inside Deploy Commander.")).toBeTruthy();
    expect(makeWire).not.toHaveBeenCalled();
  });

  it("creates an embedded wire that returns a structured error for unsupported calls", async () => {
    let handleRequest: ((call: WireSend) => Promise<RPCResponse>) | undefined;
    const wire = { end: vi.fn() } as unknown as Wire;
    const makeWire = vi.fn((handler: (call: WireSend) => Promise<RPCResponse>) => { handleRequest = handler; return wire; });
    render(<ManagerInterfaceRoot isEmbedded makeWire={makeWire}>{() => <p>Manager content</p>}</ManagerInterfaceRoot>);

    expect(screen.getByText("Manager content")).toBeTruthy();
    await expect(handleRequest?.({ type: "rpc.send", wireId: "test", request: "unknown" } as WireSend)).resolves.toEqual({ ok: false, error: { message: "Unsupported request: unknown" } });
  });

  it("ends the wire when the React manager interface unmounts", () => {
    const wire = { end: vi.fn() } as unknown as Wire;
    const { unmount } = render(<ManagerInterfaceRoot isEmbedded makeWire={() => wire}>{() => <p>Manager content</p>}</ManagerInterfaceRoot>);
    unmount();
    expect(wire.end).toHaveBeenCalledTimes(1);
  });
});
