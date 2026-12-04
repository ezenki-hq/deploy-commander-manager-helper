import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("published adapter styles include opt-in installer layout and controls", async () => {
  for (const adapter of ["react", "vue", "svelte"]) {
    const css = await readFile(
      resolve(repositoryRoot, `packages/${adapter}/dist/styles.css`),
      "utf8",
    );
    assert.match(css, /\.dcmsdk-installer/);
    assert.match(css, /\.dcmsdk-installer-fields/);
    assert.match(css, /\.dcmsdk-installer-shell \.dcmsdk-button-primary/);
    assert.match(css, /\.dcmsdk-installer-shell \.dcmsdk-create-connection-button/);
    assert.match(css, /background:\s*#38bdf8/i);
    assert.match(css, /background:\s*#7dd3fc/i);
    assert.match(css, /background:\s*#fff(?:;|\s|})/i);
    assert.match(css, /color:\s*#000(?:;|\s|})/i);
    assert.match(css, /\.dcmsdk-section/);
  }
  const angular = await readFile(
    resolve(repositoryRoot, "packages/angular/dist/styles.css"),
    "utf8",
  );
  assert.match(angular, /\.dcmsdk-installer/);
  assert.match(angular, /\.dcmsdk-installer-fields/);
  assert.match(angular, /\.dcmsdk-installer-shell \.dcmsdk-button-primary/);
  assert.match(angular, /\.dcmsdk-installer-shell \.dcmsdk-create-connection-button/);
  assert.match(angular, /background:\s*#38bdf8/i);
  assert.match(angular, /background:\s*#7dd3fc/i);
  assert.match(angular, /background:\s*#fff(?:;|\s|})/i);
  assert.match(angular, /color:\s*#000(?:;|\s|})/i);
  assert.match(angular, /\.dcmsdk-section/);
});

test("core package exposes actions and shared connection/invocation lifecycles", async () => {
  const core = await import("@ezenki/deploy-commander-manager-sdk-core");
  for (const name of [
    "createCoreActions",
    "createConnectionConsumerActions",
    "openConnectionProviderSession",
    "createConnectionSelectionController",
    "openManagerInvocationSession",
  ])
    assert.equal(typeof core[name], "function");
  assert.equal(typeof core.createRunEventSource, "function");
  assert.equal(typeof core.formatRunEvent, "function");
});

test("React package exposes configuration, connection, and invocation components", async () => {
  const react = await import("@ezenki/deploy-commander-manager-sdk-react");
  for (const name of [
    "ConfigurationSection",
    "ConnectionSection",
    "CreateConnectionSection",
    "ManagerInvocationSection",
    "RunAction",
    "LatestRunEvent",
  ])
    assert.equal(typeof react[name], "function");
  const entry = await readFile(
    resolve(repositoryRoot, "packages/react/src/index.ts"),
    "utf8",
  );
  for (const name of ["RunActionProps", "LatestRunEventProps"])
    assert.ok(entry.includes(name));
});

test("Vue package exposes configuration, connection, and invocation components", async () => {
  const vue = await import("@ezenki/deploy-commander-manager-sdk-vue");
  for (const name of [
    "ConfigurationSection",
    "ConnectionSection",
    "CreateConnectionSection",
    "ManagerInvocationSection",
    "RunAction",
    "LatestRunEvent",
  ])
    assert.ok(vue[name]);
  const entry = await readFile(
    resolve(repositoryRoot, "packages/vue/src/index.ts"),
    "utf8",
  );
  for (const name of [
    "RunActionOptions",
    "RunActionProps",
    "LatestRunEventProps",
  ])
    assert.ok(entry.includes(name));
});

test("svelte package exposes a compiler-aware Svelte entry point", async () => {
  const manifest = JSON.parse(
    await readFile(
      resolve(repositoryRoot, "packages/svelte/package.json"),
      "utf8",
    ),
  );
  assert.equal(manifest.exports["."].svelte, "./dist/index.js");
  assert.equal(manifest.exports["."].types, "./dist/index.d.ts");
  const entry = await readFile(
    resolve(repositoryRoot, "packages/svelte/src/index.ts"),
    "utf8",
  );
  for (const name of [
    "ConnectionSection",
    "CreateConnectionSection",
    "ManagerInvocationSection",
    "RunAction",
    "LatestRunEvent",
    "RunActionOptions",
    "RunActionProps",
    "LatestRunEventProps",
  ])
    assert.ok(entry.includes(name));
});

test("angular package exposes an importable entry point", async () => {
  const manifest = JSON.parse(
    await readFile(
      resolve(repositoryRoot, "packages/angular/dist/package.json"),
      "utf8",
    ),
  );
  assert.ok(manifest.exports["."].default.endsWith(".mjs"));
  assert.equal(manifest.exports["./styles.css"].default, "./styles.css");
  const entry = await readFile(
    resolve(repositoryRoot, "packages/angular/src/index.ts"),
    "utf8",
  );
  for (const name of [
    "ConnectionSection",
    "CreateConnectionSection",
    "CreateConnectionSectionBody",
    "ManagerInvocationSection",
    "ManagerInvocationCalledBody",
    "RunAction",
    "LatestRunEvent",
    "RunActionOptions",
    "RunActionProps",
    "LatestRunEventProps",
  ])
    assert.ok(entry.includes(name));
});
