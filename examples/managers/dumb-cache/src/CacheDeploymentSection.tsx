import React from "react";
import { createCoreActions } from "@ezenki/deploy-commander-manager-sdk-core";
import type { RunEventSource } from "@ezenki/deploy-commander-manager-sdk-core";
import type { Wire } from "@ezenki/deploy-commander-installer-interface";
import { RunDeploymentSection } from "../../shared/RunDeploymentSection.js";
import { buildCacheInstall, buildCacheTeardown } from "./deployment.js";

export function CacheDeploymentSection({
  wire,
  events,
}: {
  wire: Wire;
  events: RunEventSource;
}) {
  const actions = createCoreActions(wire);
  return (
    <RunDeploymentSection
      wire={wire}
      events={events}
      title="Dumb Cache"
      description="Install or remove the in-memory cache resource."
      install={{
        label: "Install",
        variant: "primary",
        start: () => actions.startRun(buildCacheInstall()),
      }}
      teardown={{
        label: "Tear down",
        variant: "danger",
        start: () => actions.startRun(buildCacheTeardown),
      }}
    >
      <p>Cache runs through Deploy Commander.</p>
    </RunDeploymentSection>
  );
}
