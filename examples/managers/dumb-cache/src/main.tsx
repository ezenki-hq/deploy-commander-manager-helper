import React from "react";
import { createRoot } from "react-dom/client";
import { ManagerInterfaceRoot } from "../../shared/ManagerInterfaceRoot.js";
import type { Wire } from "@ezenki/deploy-commander-installer-interface";
import { ConfigurationSection, CreateConnectionSection, ManagerInvocationSection } from "@ezenki/deploy-commander-manager-sdk-react";
import "@ezenki/deploy-commander-manager-sdk-react/styles.css";
import { createCacheConnectionInterfaces, parseCacheConnectionInvocation } from "./connection-provider.js";
import { buildCacheInstall, buildCacheTeardown } from "./deployment.js";

function App({ wire }: { wire: Wire }) {
  return <ManagerInvocationSection wire={wire} definition={{ parseMetadata: value => value }} standalone={() => <ConfigurationSection title="Dumb Cache" description="Install or remove the in-memory cache resource." initialData={{ action: "install" }} actions={{ install: { label: "Install", execute: async ({ coreActions }) => { await coreActions!.startRun(buildCacheInstall()); } }, teardown: { label: "Tear down", variant: "danger", execute: async ({ coreActions }) => { await coreActions!.startRun(buildCacheTeardown); } } }} coreActions={createActions(wire)}>{() => <p>Cache runs through Deploy Commander.</p>}</ConfigurationSection>} called={context => {
    try {
      const provider = createCacheConnectionInterfaces(parseCacheConnectionInvocation(context.metadata));
      return <CreateConnectionSection wire={wire} title="Connect to Dumb Cache" {...provider.createConnection}>{() => <p>Allow the calling manager to connect to the in-memory cache.</p>}</CreateConnectionSection>;
    } catch {
      return <ConfigurationSection title="Invalid connection request" initialData={{}} actions={{ reject: { label: "Return failure", variant: "danger", execute: () => context.fail({ message: "Invalid Dumb Cache connection request" }) } }}>{() => <p>The resource request could not be validated.</p>}</ConfigurationSection>;
    }
  }} />;
}
import { createCoreActions } from "@ezenki/deploy-commander-manager-sdk-core";
const createActions = createCoreActions;
createRoot(document.getElementById("root")!).render(<ManagerInterfaceRoot>{wire => <App wire={wire} />}</ManagerInterfaceRoot>);
