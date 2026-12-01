import type { Wire } from "@ezenki/deploy-commander-installer-interface";
import type {
  RunSummary,
  StartRunConfig,
} from "@ezenki/deploy-commander-manager-sdk-core";
import {
  readLastDefaultQueueRun,
  readRunById,
  selectDeploymentAction,
} from "../../shared/deployment-run-state.js";
import { buildCacheInstall, buildCacheTeardown } from "./deployment.js";

export const readCacheLastRun = readLastDefaultQueueRun;
export const readCacheRunById = readRunById;

export function selectCacheRunAction(
  lastRun: RunSummary | null,
  startRun: (config: StartRunConfig) => Promise<{ id: string }>,
) {
  return selectDeploymentAction(
    lastRun,
    {
      label: "Install",
      start: () => startRun(buildCacheInstall()),
    },
    {
      label: "Tear down",
      variant: "danger",
      start: () => startRun(buildCacheTeardown),
    },
  );
}

export type { Wire };
