import React, { useEffect, useState } from "react";
import { createWire } from "@ezenki/deploy-commander-installer-interface";
import { RPC } from "@ezenki/deploy-commander-installer-interface";
import type { Events } from "@ezenki/deploy-commander-installer-interface";
import type { RunEventSource } from "@ezenki/deploy-commander-manager-sdk-core";
import { createRunEventSource } from "@ezenki/deploy-commander-manager-sdk-core";
import type {
  RPCResponse,
  Wire,
  WireSend,
} from "@ezenki/deploy-commander-installer-interface";
import type { ReactNode } from "react";
import { InstallerShell } from "./InstallerShell.js";

export type ManagerWireFactory = (
  handleIncomingCall: (call: WireSend) => Promise<RPCResponse>,
  handleEvent?: (event: Events.InterfaceEvent) => void,
) => Wire;

export function createManagerWire(
  embedded: boolean,
  makeWire: ManagerWireFactory = createWire,
  handleEvent?: (event: Events.InterfaceEvent) => void,
): Wire | undefined {
  if (!embedded) return undefined;
  return makeWire(
    async (call) => ({
      ok: false,
      error: { message: `Unsupported request: ${call.request}` },
    }),
    handleEvent,
  );
}

function createManagerInterface(
  embedded: boolean,
  makeWire: ManagerWireFactory = createWire,
) {
  if (!embedded) return undefined;
  const wireRef: { current?: Wire } = {};
  const events = createRunEventSource(async (id) => {
    const run = await RPC.SetupCheckedRPCCaller(wireRef.current!).getRun(id);
    return run.run;
  });
  const wire = makeWire(
    async (call) => ({
      ok: false,
      error: { message: `Unsupported request: ${call.request}` },
    }),
    (event) => {
      void events.receive(event);
    },
  );
  wireRef.current = wire;
  return { wire, events };
}

interface ManagerInterfaceRootProps {
  children(wire: Wire, events: RunEventSource): ReactNode;
  isEmbedded?: boolean;
  makeWire?: ManagerWireFactory;
  manager?: "Dumb Cache" | "Dumb Cache Setter";
}

export function ManagerInterfaceRoot({
  children,
  isEmbedded = window.parent !== window,
  makeWire,
  manager = "Dumb Cache",
}: ManagerInterfaceRootProps) {
  const [managerInterface] = useState(() =>
    createManagerInterface(isEmbedded, makeWire),
  );
  useEffect(() => () => managerInterface?.wire.end(), [managerInterface]);

  return (
    <InstallerShell manager={manager}>
      {managerInterface ? (
        children(managerInterface.wire, managerInterface.events)
      ) : (
        <p className="dcmsdk-installer-open-notice">
          Open this manager inside Deploy Commander to continue.
        </p>
      )}
    </InstallerShell>
  );
}
