import React, { useState } from "react";
import type { Wire } from "@ezenki/deploy-commander-installer-interface";
import { createCoreActions } from "@ezenki/deploy-commander-manager-sdk-core";
import type { RunEventSource } from "@ezenki/deploy-commander-manager-sdk-core";
import { ConnectionSection } from "@ezenki/deploy-commander-manager-sdk-react";
import { RunDeploymentSection } from "../../shared/RunDeploymentSection.js";
import { buildSetterTeardown, installSetter } from "./deployment.js";

export function DumbCacheSetterManager({
  wire,
  events,
}: {
  wire: Wire;
  events: RunEventSource;
}) {
  const [ids, setIds] = useState<readonly string[]>([]);
  const [port, setPort] = useState(8081);
  const actions = createCoreActions(wire);
  return (
    <>
      <ConnectionSection
        wire={wire}
        className="dcmsdk-installer-connection-picker"
        resource={{ filters: { type: "dumb-cache", external: false } }}
        autoSelectSingleConnection
        data={{ connectionIds: ids }}
        onDataChange={(data) => setIds(data.connectionIds)}
        onSelectionChange={setIds}
      />
      <RunDeploymentSection
        wire={wire}
        events={events}
        title="Dumb Cache Setter"
        description="Install the cache client and open its local web interface."
        install={{
          label: "Install Setter",
          variant: "primary",
          start: async () => {
            if (ids.length !== 1)
              throw new Error("Select one cache connection");
            return installSetter(wire, ids[0]!, port);
          },
        }}
        teardown={{
          label: "Tear down",
          variant: "danger",
          start: () => actions.startRun(buildSetterTeardown),
        }}
      >
        <label className="dcmsdk-field">
          <span className="dcmsdk-label">Local port</span>
          <input
            className="dcmsdk-input"
            type="number"
            min="1"
            max="65535"
            value={port}
            onChange={(event) => setPort(Number(event.target.value))}
          />
        </label>
      </RunDeploymentSection>
    </>
  );
}
