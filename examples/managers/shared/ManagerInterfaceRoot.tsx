import React, { useEffect, useState } from "react";
import { createWire } from "@ezenki/deploy-commander-installer-interface";
import type { RPCResponse, Wire, WireSend } from "@ezenki/deploy-commander-installer-interface";
import type { ReactNode } from "react";

export type ManagerWireFactory = (handleIncomingCall: (call: WireSend) => Promise<RPCResponse>) => Wire;

export function createManagerWire(embedded: boolean, makeWire: ManagerWireFactory = createWire): Wire | undefined {
  if (!embedded) return undefined;
  return makeWire(async (call) => ({
    ok: false,
    error: { message: `Unsupported request: ${call.request}` },
  }));
}

interface ManagerInterfaceRootProps {
  children(wire: Wire): ReactNode;
  isEmbedded?: boolean;
  makeWire?: ManagerWireFactory;
}

export function ManagerInterfaceRoot({ children, isEmbedded = window.parent !== window, makeWire }: ManagerInterfaceRootProps) {
  const [wire] = useState(() => createManagerWire(isEmbedded, makeWire));
  useEffect(() => () => wire?.end(), [wire]);

  if (!wire) return <p>Open this manager inside Deploy Commander.</p>;
  return <>{children(wire)}</>;
}
