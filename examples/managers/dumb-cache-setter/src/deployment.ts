import {
  createCoreActions,
  type RunStarted,
  type StartRunConfig,
} from "@ezenki/deploy-commander-manager-sdk-core";
import type { Wire } from "@ezenki/deploy-commander-installer-interface";
import {
  CACHE_RESOURCE_NAME,
  CACHE_RESOURCE_TYPE,
  CACHE_URL,
} from "../../shared/cache-contract.js";

export function buildSetterInstall(
  connectionId: string,
  resourceId: string,
  cacheUrl: string,
  hostPort: number,
): StartRunConfig {
  if (
    !connectionId.trim() ||
    !resourceId.trim() ||
    !Number.isSafeInteger(hostPort) ||
    hostPort < 1 ||
    hostPort > 65535 ||
    cacheUrl !== CACHE_URL
  )
    throw new TypeError("Invalid cache connection or application port");
  return {
    action: "setup",
    metadata: {
      services: {
        "dumb-cache-setter": {
          image: "ezenki/dumb-cache-setter:latest",
          environment: { CACHE_URL: cacheUrl },
          bindings: [
            { container_port: 8080, host_port: hostPort, host_ip: "127.0.0.1" },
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
  };
}
export async function installSetter(
  wire: Wire,
  connectionId: string,
  hostPort: number,
): Promise<RunStarted> {
  const actions = createCoreActions(wire);
  const managerId = await (
    await import("@ezenki/deploy-commander-installer-interface")
  ).RPC.SetupRPCCaller(wire).getManager();
  let detail;
  try {
    detail = await actions.getConnection(connectionId);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "RPC returned a different connection ID"
    )
      throw new Error(
        "Deploy Commander returned a different connection than the one selected.",
      );
    throw error;
  }
  if (
    detail.connection.id !== connectionId ||
    detail.config.id !== connectionId
  )
    throw new Error(
      "Deploy Commander returned a different connection than the one selected.",
    );
  if (
    detail.connection.manager !== managerId ||
    detail.config.manager !== managerId
  )
    throw new Error("Connection is not owned by this manager");
  const resource = await actions.getResource(detail.connection.resource);
  if (!resource)
    throw new Error(
      "The selected connection’s cache resource is missing or inaccessible. Select an available Dumb Cache resource.",
    );
  if (
    resource.type !== CACHE_RESOURCE_TYPE ||
    resource.name !== CACHE_RESOURCE_NAME
  )
    throw new Error(
      "The linked resource must have both type and name set to dumb-cache.",
    );
  if (resource.external)
    throw new Error("The linked Dumb Cache resource is external.");
  if (resource.manager === managerId)
    throw new Error(
      "The linked cache resource is owned by Setter. Select a resource owned by the Dumb Cache manager.",
    );
  if (detail.connection.external)
    throw new Error(
      "The selected connection is external. Select an internal Dumb Cache connection.",
    );
  const metadata = detail.config.metadata;
  const cacheUrl =
    metadata && typeof metadata === "object" && "url" in metadata
      ? (metadata as { url?: unknown }).url
      : metadata &&
          typeof metadata === "object" &&
          "metadata" in metadata &&
          metadata.metadata &&
          typeof metadata.metadata === "object"
        ? (metadata.metadata as { url?: unknown }).url
        : undefined;
  if (cacheUrl !== CACHE_URL)
    throw new Error(
      `The selected connection must specify ${CACHE_URL} as its cache URL. Create a connection through Dumb Cache.`,
    );
  return actions.startRun(
    buildSetterInstall(connectionId, resource.id, CACHE_URL, hostPort),
  );
}
export const buildSetterTeardown: StartRunConfig = { action: "teardown" };
