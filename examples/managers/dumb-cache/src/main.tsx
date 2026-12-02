import React from "react";
import { createRoot } from "react-dom/client";
import { ManagerInterfaceRoot } from "../../shared/ManagerInterfaceRoot.js";
import type { Wire } from "@ezenki/deploy-commander-installer-interface";
import {
  ConfigurationSection,
  CreateConnectionSection,
  ManagerInvocationSection,
} from "@ezenki/deploy-commander-manager-sdk-react";
import "@ezenki/deploy-commander-manager-sdk-react/styles.css";
import {
  createCacheConnectionInterfaces,
  parseCacheConnectionInvocation,
} from "./connection-provider.js";
import { CacheDeploymentSection } from "./CacheDeploymentSection.js";
import type { RunEventSource } from "@ezenki/deploy-commander-manager-sdk-core";
import { InstallerHeading } from "../../shared/InstallerShell.js";

function App({ wire, events }: { wire: Wire; events: RunEventSource }) {
  return (
    <ManagerInvocationSection
      wire={wire}
      definition={{ parseMetadata: (value) => value }}
      standalone={() => <CacheDeploymentSection wire={wire} events={events} />}
      called={(context) => {
        try {
          const provider = createCacheConnectionInterfaces(
            parseCacheConnectionInvocation(context.metadata),
          );
          return (
            <>
              <InstallerHeading
                eyebrow="Connection"
                title="Connect to Dumb Cache"
                description="Allow the calling manager to connect to the in-memory cache."
              />
              <CreateConnectionSection
                wire={wire}
                title="Connection details"
                {...provider.createConnection}
              >
                {() => (
                  <p>
                    Allow the calling manager to connect to the in-memory cache.
                  </p>
                )}
              </CreateConnectionSection>
            </>
          );
        } catch {
          return (
            <>
              <InstallerHeading
                eyebrow="Connection"
                title="Invalid connection request"
                description="The resource request could not be validated."
              />
              <ConfigurationSection
                title="Request details"
                initialData={{}}
                actions={{
                  reject: {
                    label: "Return failure",
                    variant: "danger",
                    execute: () =>
                      context.fail({
                        message: "Invalid Dumb Cache connection request",
                      }),
                  },
                }}
              >
                {() => <p>The resource request could not be validated.</p>}
              </ConfigurationSection>
            </>
          );
        }
      }}
    />
  );
}
createRoot(document.getElementById("root")!).render(
  <ManagerInterfaceRoot manager="Dumb Cache">
    {(wire, events) => <App wire={wire} events={events} />}
  </ManagerInterfaceRoot>,
);
