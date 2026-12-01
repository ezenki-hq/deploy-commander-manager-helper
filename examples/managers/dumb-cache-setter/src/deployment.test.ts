import { describe, expect, it } from "vitest";
import {
  buildSetterInstall,
  buildSetterTeardown,
  installSetter,
} from "./deployment.js";

describe("Dumb Cache Setter runner input", () => {
  const connectionId = "22222222-2222-4222-8222-222222222222";
  const resourceId = "11111111-1111-4111-8111-111111111111";
  const connection = {
    id: connectionId,
    manager: "setter-manager",
    resource: resourceId,
    external: false,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  const cache = {
    id: resourceId,
    manager: "cache-manager",
    name: "dumb-cache",
    type: "dumb-cache",
    external: false,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  function createWire(
    options: {
      connection?: Record<string, unknown>;
      config?: Record<string, unknown>;
      resource?: Record<string, unknown> | null;
      resourceError?: string;
      connectionError?: string;
    } = {},
  ) {
    const calls: { request: string; payload: Record<string, unknown> }[] = [];
    const wire = {
      async sendRPC(call: {
        request: string;
        payload: Record<string, unknown>;
      }) {
        calls.push(call);
        if (call.request === "getManager")
          return { ok: true, result: "setter-manager" };
        if (call.request === "getConnection") {
          if (options.connectionError)
            return { ok: false, error: { message: options.connectionError } };
          return {
            ok: true,
            result: {
              connection: { ...connection, ...options.connection },
              config: {
                ...connection,
                metadata: { url: "http://dumb-cache:8080" },
                ...options.config,
              },
            },
          };
        }
        if (call.request === "getResources") {
          if (options.resourceError)
            return { ok: false, error: { message: options.resourceError } };
          const items =
            options.resource === null
              ? []
              : [{ ...cache, ...options.resource }];
          return {
            ok: true,
            result: { items, limit: 50, offset: 0, total: items.length },
          };
        }
        if (call.request === "start")
          return {
            ok: true,
            result: { id: "run-1", queued_at: "now", status: 0 },
          };
        throw new Error(`unexpected RPC ${call.request}`);
      },
      end() {},
    };
    return { wire: wire as never, calls };
  }
  it("references both authorized IDs and configures the application origin", () => {
    const input = buildSetterInstall(
      "connection-1",
      "resource-1",
      "http://dumb-cache:8080",
      8081,
    );
    expect(input.metadata?.services?.["dumb-cache-setter"]).toMatchObject({
      image: "ezenki/dumb-cache-setter:latest",
      environment: { CACHE_URL: "http://dumb-cache:8080" },
      bindings: [
        { container_port: 8080, host_port: 8081, host_ip: "127.0.0.1" },
      ],
      connections: [
        {
          type: "Connection",
          data: { resource: "resource-1", connection: "connection-1" },
        },
      ],
    });
  });
  it("rejects invalid identifiers and ports", () => {
    expect(() =>
      buildSetterInstall("", "r", "http://dumb-cache:8080", 8081),
    ).toThrow();
    expect(() =>
      buildSetterInstall("c", "r", "http://dumb-cache:8080", 65536),
    ).toThrow();
  });
  it("uses full runner teardown", () =>
    expect(buildSetterTeardown).toEqual({ action: "teardown" }));

  it("preflights an authorized owner connection before starting the exact runner plan", async () => {
    const { wire, calls } = createWire();
    await installSetter(wire, connectionId, 9090);
    expect(calls.map((call) => call.request)).toEqual([
      "getManager",
      "getConnection",
      "getResources",
      "start",
    ]);
    expect(calls[2]?.payload).toMatchObject({ limit: 50, offset: 0 });
    expect(calls[3]?.payload).toMatchObject({
      action: "setup",
      runner: "ezenki/deploy-commander-runner:latest",
      platform: "docker",
      metadata: {
        services: {
          "dumb-cache-setter": {
            environment: { CACHE_URL: "http://dumb-cache:8080" },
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

  it.each([
    ["flat", { url: "http://dumb-cache:8080" }],
    ["legacy wrapped", { metadata: { url: "http://dumb-cache:8080" } }],
  ])("installs from %s cache URL metadata", async (_label, metadata) => {
    const { wire, calls } = createWire({ config: { metadata } });
    await installSetter(wire, connectionId, 9090);
    expect(calls.at(-1)?.payload).toMatchObject({
      metadata: {
        services: {
          "dumb-cache-setter": {
            environment: { CACHE_URL: "http://dumb-cache:8080" },
            bindings: [{ container_port: 8080, host_port: 9090 }],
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

  it("rejects invalid flat metadata even when a valid wrapped URL exists", async () => {
    const { wire, calls } = createWire({
      config: {
        metadata: { url: "wrong", metadata: { url: "http://dumb-cache:8080" } },
      },
    });
    await expect(installSetter(wire, connectionId, 8081)).rejects.toThrow(
      "must specify http://dumb-cache:8080 as its cache URL",
    );
    expect(calls.some((call) => call.request === "start")).toBe(false);
  });

  it.each([
    [
      "missing cache resource",
      { resource: null },
      "The selected connection’s cache resource is missing or inaccessible.",
    ],
    [
      "wrong resource kind",
      { resource: { type: "other" } },
      "The linked resource must have both type and name set to dumb-cache.",
    ],
    [
      "external cache resource",
      { resource: { external: true } },
      "The linked Dumb Cache resource is external.",
    ],
    [
      "cache resource owned by Setter",
      { resource: { manager: "setter-manager" } },
      "The linked cache resource is owned by Setter.",
    ],
    [
      "external connection",
      { connection: { external: true } },
      "The selected connection is external.",
    ],
    [
      "missing metadata",
      { config: { metadata: null } },
      "The selected connection must specify http://dumb-cache:8080 as its cache URL.",
    ],
    [
      "non-object metadata",
      { config: { metadata: "invalid" } },
      "The selected connection must specify http://dumb-cache:8080 as its cache URL.",
    ],
    [
      "incorrect cache URL",
      { config: { metadata: { url: "http://other:8080" } } },
      "The selected connection must specify http://dumb-cache:8080 as its cache URL.",
    ],
    [
      "malformed legacy cache URL",
      {
        config: {
          metadata: { metadata: { url: { value: "http://dumb-cache:8080" } } },
        },
      },
      "The selected connection must specify http://dumb-cache:8080 as its cache URL.",
    ],
    [
      "malformed legacy wrapper",
      { config: { metadata: { metadata: "invalid" } } },
      "The selected connection must specify http://dumb-cache:8080 as its cache URL.",
    ],
  ])(
    "explains %s and does not start a run",
    async (_name, options, message) => {
      const { wire, calls } = createWire(
        options as Parameters<typeof createWire>[0],
      );
      await expect(installSetter(wire, connectionId, 8081)).rejects.toThrow(
        message as string,
      );
      expect(calls.some((call) => call.request === "start")).toBe(false);
    },
  );

  it("preserves Deploy Commander errors from connection reads", async () => {
    const { wire } = createWire({
      connectionError: "Connection access denied",
    });
    await expect(installSetter(wire, connectionId, 8081)).rejects.toThrow(
      "Connection access denied",
    );
  });

  it("explains when Deploy Commander returns a different connection ID", async () => {
    const { wire, calls } = createWire({ connection: { id: "another-id" } });
    await expect(installSetter(wire, connectionId, 8081)).rejects.toThrow(
      "Deploy Commander returned a different connection than the one selected.",
    );
    expect(calls.some((call) => call.request === "start")).toBe(false);
  });

  it("explains when the connection configuration has a different owner", async () => {
    const { wire, calls } = createWire({
      config: { manager: "another-manager" },
    });
    await expect(installSetter(wire, connectionId, 8081)).rejects.toThrow(
      "Connection is not owned by this manager",
    );
    expect(calls.some((call) => call.request === "start")).toBe(false);
  });

  it("rejects a connection belonging to another consuming manager", async () => {
    const wire = {
      async sendRPC(call: { request: string }) {
        if (call.request === "getManager")
          return { ok: true, result: "setter-manager" };
        return {
          ok: true,
          result: {
            connection: {
              id: connectionId,
              manager: "other",
              resource: resourceId,
              external: false,
              created_at: "2026-01-01T00:00:00.000Z",
              updated_at: "2026-01-01T00:00:00.000Z",
            },
            config: {
              id: connectionId,
              manager: "other",
              resource: resourceId,
              external: false,
              created_at: "2026-01-01T00:00:00.000Z",
              updated_at: "2026-01-01T00:00:00.000Z",
              metadata: {},
              platform_connection: {},
            },
          },
        };
      },
      end() {},
    };
    await expect(
      installSetter(wire as never, connectionId, 8081),
    ).rejects.toThrow("not owned by this manager");
  });
});
