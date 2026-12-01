import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { JSDOM } from "jsdom";
import { setTimeout as delay } from "node:timers/promises";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.getComputedStyle = dom.window.getComputedStyle;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(globalThis, "navigator", { configurable: true, value: dom.window.navigator });

const React = await import("react");
const { cleanup, fireEvent, render, screen, waitFor } = await import("@testing-library/react");
const userEvent = (await import("@testing-library/user-event")).default;
const {
  ConfigurationGroup,
  ConfigurationSection,
  SectionActions,
  SectionStatus,
  RunAction,
  LatestRunEvent,
} = await import("../packages/react/dist/index.js");
const { createRunEventSource } = await import("../packages/core/dist/run-events.js");

afterEach(() => cleanup());

test("React package exports the four configuration components", () => {
  assert.equal(typeof ConfigurationSection, "function");
  assert.equal(typeof SectionActions, "function");
  assert.equal(typeof SectionStatus, "function");
  assert.equal(typeof ConfigurationGroup, "function");
});

test("controlled section edits call onDataChange and actions receive current data", async () => {
  const changes = [];
  const received = [];
  const actions = {
    inspect: {
      label: "Inspect",
      execute: ({ data }) => received.push(data.name),
    },
  };
  const view = render(React.createElement(ConfigurationSection, {
    title: "Profile",
    data: { name: "before" },
    onDataChange: (next) => changes.push(next),
    actions,
    children: ({ data, setData }) => React.createElement("input", {
      "aria-label": "Name",
      value: data.name,
      onChange: (event) => setData({ name: event.target.value }),
    }),
  }));

  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "after" } });
  view.rerender(React.createElement(ConfigurationSection, {
    title: "Profile",
    data: { name: "after" },
    onDataChange: (next) => changes.push(next),
    actions,
    children: ({ data, setData }) => React.createElement("input", {
      "aria-label": "Name",
      value: data.name,
      onChange: (event) => setData({ name: event.target.value }),
    }),
  }));
  await React.act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Inspect" }));
    await Promise.resolve();
  });
  assert.deepEqual(changes, [{ name: "after" }]);
  assert.deepEqual(received, ["after"]);
});

test("internal section accepts initial data and a typed host ref update", async () => {
  const ref = React.createRef();
  render(React.createElement(ConfigurationSection, {
    ref,
    title: "Internal",
    initialData: { name: "initial" },
    children: ({ data }) => React.createElement("p", null, data.name),
  }));

  await React.act(async () => ref.current.setData({ name: "updated" }));
  assert.equal(screen.getByText("updated").textContent, "updated");
});

test("loader runs under Strict Mode and cancelled results do not replace newer data", async () => {
  const signals = [];
  let resolveFirst;
  const loadData = (signal) => {
    signals.push(signal);
    if (signals.length === 1) return new Promise((resolve) => { resolveFirst = resolve; });
    return Promise.resolve({ name: "loaded" });
  };
  render(React.createElement(React.StrictMode, null,
    React.createElement(ConfigurationSection, {
      title: "Loaded",
      initialData: { name: "initial" },
      loadData,
      children: ({ data }) => React.createElement("p", null, data.name),
    }),
  ));

  await waitFor(() => assert.equal(screen.getByText("loaded").textContent, "loaded"));
  assert.ok(signals.some((signal) => signal.aborted));
  await React.act(async () => {
    resolveFirst({ name: "stale" });
    await Promise.resolve();
  });
  assert.equal(screen.getByText("loaded").textContent, "loaded");
});

test("read-only section hides actions unless explicitly allowed", async () => {
  const called = [];
  render(React.createElement(ConfigurationSection, {
    title: "Read only",
    initialData: { name: "locked" },
    readOnly: true,
    actions: {
      hidden: { label: "Hidden", execute: () => called.push("hidden") },
      allowed: { label: "Allowed", allowInReadOnly: true, execute: () => called.push("allowed") },
    },
      children: ({ data }) => React.createElement("input", { "aria-label": "Name", value: data.name, onChange: () => undefined }),
  }));

  assert.equal(screen.queryByRole("button", { name: "Hidden" }), null);
  assert.equal(screen.getByRole("textbox", { name: "Name" }).matches(":disabled"), true);
  await React.act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Allowed" }));
    await Promise.resolve();
  });
  assert.deepEqual(called, ["allowed"]);
});

test("action conditions, keyboard activation and pending state prevent repeated activation", async () => {
  let finish;
  let calls = 0;
  render(React.createElement(SectionActions, {
    data: { enabled: true },
    actions: {
      hidden: { label: "Hidden", visible: false, execute: () => assert.fail("hidden action ran") },
      deploy: {
        label: "Deploy",
        disabled: (data) => !data.enabled,
        execute: () => {
          calls += 1;
          return new Promise((resolve) => { finish = resolve; });
        },
      },
    },
  }));

  const button = screen.getByRole("button", { name: "Deploy" });
  const user = userEvent.setup();
  button.focus();
  await user.keyboard("{Enter}");
  await user.click(button);
  assert.equal(calls, 1);
  assert.equal(button.disabled, true);
  assert.equal(screen.queryByRole("button", { name: "Hidden" }), null);
  await React.act(async () => {
    finish();
    await delay(0);
  });
  await waitFor(() => assert.ok(screen.getByText("Deploy complete")));
  assert.equal(button.disabled, false);
});

test("status uses a live region and error alert", () => {
  const { rerender } = render(React.createElement(SectionStatus, { status: { kind: "loading" } }));
  assert.equal(screen.getByRole("status").getAttribute("aria-live"), "polite");

  rerender(React.createElement(SectionStatus, { status: { kind: "error", error: new Error("Denied") } }));
  assert.equal(screen.getByRole("alert").textContent, "Denied");
});

test("configuration group supports its responsive two-column variant", () => {
  const { container } = render(React.createElement(ConfigurationGroup, { columns: 2 },
    React.createElement("div", null, "One"),
    React.createElement("div", null, "Two"),
  ));
  assert.equal(container.firstElementChild.className, "dcmsdk-group dcmsdk-group-two");
  assert.equal(screen.getByText("One").textContent, "One");
});

test("configuration section and standalone run action render the manager-selected action", () => {
  const lastRun = { action: "setup", status: 2 };
  const selectAction = (run) => ({ label: run ? "Tear down" : "Install", execute: () => {} });
  const { rerender } = render(React.createElement(ConfigurationSection, {
    title: "Cache",
    initialData: {},
    runAction: { lastRun, selectAction },
    children: () => null,
  }));
  assert.ok(screen.getByRole("button", { name: "Tear down" }));
  rerender(React.createElement(RunAction, { data: {}, lastRun: null, selectAction }));
  assert.ok(screen.getByRole("button", { name: "Install" }));
});

test("configuration section with a null selected action keeps the body visible", () => {
  render(React.createElement(ConfigurationSection, {
    title: "Cache",
    initialData: {},
    runAction: { lastRun: null, selectAction: () => null },
    children: () => React.createElement("p", null, "Deployment settings"),
  }));

  assert.equal(screen.getByText("Deployment settings").textContent, "Deployment settings");
  assert.equal(screen.queryByRole("button"), null);
});

test("selected section action shares pending, loading, and read-only rules with static actions", async () => {
  let finish;
  const runAction = {
    lastRun: null,
    selectAction: () => ({
      label: "Install",
      allowInReadOnly: true,
      execute: () => new Promise((resolve) => { finish = resolve; }),
    }),
  };
  const props = {
    title: "Cache",
    initialData: {},
    actions: { inspect: { label: "Inspect", execute: () => {} } },
    runAction,
    children: () => null,
  };
  const view = render(React.createElement(ConfigurationSection, props));
  const install = screen.getByRole("button", { name: "Install" });
  fireEvent.click(install);
  assert.equal(screen.getByRole("button", { name: "Inspect" }).disabled, true);
  await React.act(async () => {
    finish();
    await Promise.resolve();
  });
  view.rerender(React.createElement(ConfigurationSection, { ...props, loading: true }));
  assert.equal(screen.getByRole("button", { name: "Install" }).disabled, true);
  assert.equal(screen.getByRole("button", { name: "Inspect" }).disabled, true);
  view.rerender(React.createElement(ConfigurationSection, { ...props, readOnly: true }));
  assert.equal(screen.getByRole("button", { name: "Install" }).disabled, false);
  assert.equal(screen.queryByRole("button", { name: "Inspect" }), null);
});

test("a section replaces the selected action when lastRun changes and passes current data", async () => {
  const received = [];
  const selectAction = (lastRun) => ({
    label: lastRun ? "Tear down" : "Install",
    execute: ({ data }) => received.push(data.name),
  });
  const props = {
    title: "Cache",
    initialData: { name: "Dumb Cache" },
    actions: { inspect: { label: "Inspect", execute: () => {} } },
    children: ({ data }) => React.createElement("p", null, data.name),
  };
  const view = render(
    React.createElement(ConfigurationSection, {
      ...props,
      runAction: { lastRun: null, selectAction },
    }),
  );
  assert.ok(screen.getByRole("button", { name: "Install" }));
  view.rerender(
    React.createElement(ConfigurationSection, {
      ...props,
      runAction: {
        lastRun: { action: "setup", status: 2 },
        selectAction,
      },
    }),
  );
  assert.ok(screen.getByRole("button", { name: "Tear down" }));
  assert.ok(screen.getByRole("button", { name: "Inspect" }));
  await React.act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Tear down" }));
    await Promise.resolve();
  });
  assert.deepEqual(received, ["Dumb Cache"]);
});

test("latest run event stays hidden until the selected queue receives an event", async () => {
  let listener;
  let latest;
  const source = {
    subscribe: (_queue, callback) => { listener = callback; return () => { listener = undefined; }; },
    getLatestEvent: () => latest,
  };
  render(React.createElement(LatestRunEvent, { source }));
  assert.equal(screen.queryByRole("status"), null);
  await React.act(async () => { latest = { run_id: "run", message: "Ready" }; listener(); });
  assert.equal(screen.getByRole("status").textContent, "Ready");
});

test("latest run event follows exact queue and source changes and detaches old listeners", async () => {
  const makeSource = () => createRunEventSource(async (id) => ({
    id,
    sub_queue: id === "named" ? "main" : undefined,
  }));
  const first = makeSource();
  const second = makeSource();
  const view = render(React.createElement(LatestRunEvent, { source: first }));
  await React.act(async () => {
    await first.receive({ eventType: "run-update", data: { type: "event", payload: { run_id: "default", message: "Default ready" } } });
  });
  assert.equal(screen.getByRole("status").textContent, "Default ready");
  view.rerender(React.createElement(LatestRunEvent, { source: first, queue: "main" }));
  assert.equal(screen.queryByRole("status"), null);
  await React.act(async () => {
    await first.receive({ eventType: "run-update", data: { type: "event", payload: { run_id: "named", message: "Named ready" } } });
  });
  assert.equal(screen.getByRole("status").textContent, "Named ready");
  view.rerender(React.createElement(LatestRunEvent, { source: second, queue: "main" }));
  assert.equal(screen.queryByRole("status"), null);
  await React.act(async () => {
    await first.receive({ eventType: "run-update", data: { type: "event", payload: { run_id: "named", message: "Stale source" } } });
  });
  assert.equal(screen.queryByRole("status"), null);
  await React.act(async () => {
    await second.receive({ eventType: "run-update", data: { type: "event", payload: { run_id: "named", message: "Fresh source" } } });
  });
  assert.equal(screen.getByRole("status").textContent, "Fresh source");
  view.unmount();
});
