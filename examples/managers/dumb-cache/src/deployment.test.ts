import { describe, expect, it } from "vitest";
import { buildCacheInstall, buildCacheTeardown } from "./deployment.js";
import {
  createCacheConnectionInterfaces,
  parseCacheConnectionInvocation,
  prepareCacheConnection,
} from "./connection-provider.js";

describe("Dumb Cache runner input", () => {
  it("publishes a stable resource on its private Docker service", () => {
    const input = buildCacheInstall();
    expect(input.action).toBe("setup");
    expect(input.metadata?.services?.["dumb-cache"]?.image).toBe(
      "ezenki/dumb-cache:latest",
    );
    expect(input.metadata?.services?.["dumb-cache"]?.aliases).toEqual([
      "dumb-cache",
    ]);
    expect(input.metadata?.services?.["dumb-cache"]?.resources).toEqual([
      {
        resource_type: "dumb-cache",
        name: "dumb-cache",
        metadata: { url: "http://dumb-cache:8080" },
      },
    ]);
  });
  it("uses the runner teardown action", () =>
    expect(buildCacheTeardown).toEqual({ action: "teardown" }));
});

describe("Dumb Cache connection provider", () => {
  it("accepts the documented resource ID invocation envelope", () => {
    expect(
      parseCacheConnectionInvocation({
        purpose: "createConnection",
        resourceId: "cache-resource",
      }),
    ).toBe("cache-resource");
  });

  it("rejects malformed or unrelated invocation metadata", () => {
    expect(() =>
      parseCacheConnectionInvocation({ url: "http://dumb-cache:8080" }),
    ).toThrow("Invalid Dumb Cache connection request");
  });

  it("validates the manager-owned cache resource before preparing connection metadata", () => {
    const context = {
      callingManagerId: "setter-manager",
      existingConnections: [],
      resource: {
        resource: {
          id: "cache-resource",
          manager: "cache-manager",
          name: "dumb-cache",
          type: "dumb-cache",
          external: false,
        },
        config: { metadata: { url: "http://dumb-cache:8080" } },
      },
    };
    expect(prepareCacheConnection(context as never)).toEqual({
      metadata: { url: "http://dumb-cache:8080" },
    });
    expect(() =>
      prepareCacheConnection({
        ...context,
        resource: {
          ...context.resource,
          resource: { ...context.resource.resource, type: "other-resource" },
        },
      } as never),
    ).toThrow("not owned by this manager");
  });

  it("binds the requested resource ID to the provider settings handler", () => {
    const context = {
      callingManagerId: "setter-manager",
      existingConnections: [],
      resource: {
        resource: {
          id: "cache-resource",
          manager: "cache-manager",
          name: "dumb-cache",
          type: "dumb-cache",
          external: false,
        },
        config: { metadata: { url: "http://dumb-cache:8080" } },
      },
    };
    const provider =
      createCacheConnectionInterfaces("cache-resource").createConnection;
    expect(provider.onCreateConnection({}, context as never)).toEqual({
      metadata: { url: "http://dumb-cache:8080" },
    });
    expect(() =>
      provider.onCreateConnection({}, {
        ...context,
        resource: {
          ...context.resource,
          resource: { ...context.resource.resource, id: "another-resource" },
        },
      } as never),
    ).toThrow("does not match the requested cache resource");
  });
});
