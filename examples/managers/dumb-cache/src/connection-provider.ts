import {
  isCreateConnectionInterfaceMetadata,
  type ConnectionProviderContext,
  type ResourceProviderInterfaces,
} from "@ezenki/deploy-commander-manager-sdk-core";
import {
  isCacheResource,
  parseCacheMetadata,
} from "../../shared/cache-contract.js";

type CacheConnectionSettings = Record<string, never>;

export function parseCacheConnectionInvocation(value: unknown): string {
  if (!isCreateConnectionInterfaceMetadata(value))
    throw new TypeError("Invalid Dumb Cache connection request");
  return value.resourceId;
}

export function prepareCacheConnection(context: ConnectionProviderContext) {
  if (!isCacheResource(context.resource.resource))
    throw new TypeError(
      "Requested resource is not owned by this manager as a Dumb Cache resource",
    );
  const metadata = parseCacheMetadata(context.resource.config.metadata);
  return { metadata: { url: metadata.url } };
}

export function createCacheConnectionInterfaces(
  requestedResourceId: string,
): ResourceProviderInterfaces<CacheConnectionSettings> {
  return {
    createConnection: {
      initialSettings: (): CacheConnectionSettings => ({}),
      onCreateConnection: (_settings, context) => {
        if (context.resource.resource.id !== requestedResourceId)
          throw new TypeError(
            "Owned cache resource does not match the requested cache resource",
          );
        return prepareCacheConnection(context);
      },
    },
  } satisfies ResourceProviderInterfaces<CacheConnectionSettings>;
}
