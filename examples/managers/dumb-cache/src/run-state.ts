import {
  STATUS_DONE,
  STATUS_FAILED,
  STATUS_QUEUED,
  STATUS_RUNNING,
  RPC,
  type Wire,
} from "@ezenki/deploy-commander-installer-interface";
import type {
  RunSummary,
  SectionAction,
  StartRunConfig,
} from "@ezenki/deploy-commander-manager-sdk-core";
import { buildCacheInstall, buildCacheTeardown } from "./deployment.js";

export async function readCacheLastRun(wire: Wire): Promise<RunSummary | null> {
  const caller = RPC.SetupCheckedRPCCaller(wire);
  let offset = 0;
  let total = Number.POSITIVE_INFINITY;
  while (offset < total) {
    const page = await caller.getRuns({
      sort: "-created_at",
      limit: 50,
      offset,
    });
    if (page.offset !== offset)
      throw new TypeError("Run history returned an unexpected offset");
    total = page.total;
    const mainQueueRun = page.items.find((run) => run.sub_queue === undefined);
    if (mainQueueRun) return mainQueueRun;
    if (!page.items.length && offset < total)
      throw new TypeError("Run history stopped before its reported total");
    offset += page.items.length;
  }
  return null;
}

export async function readCacheRunById(
  wire: Wire,
  runId: string,
): Promise<RunSummary> {
  const result = await RPC.SetupCheckedRPCCaller(wire).getRun(runId);
  if (result.run.id !== runId)
    throw new TypeError("Run lookup returned a different ID");
  return result.run;
}

export function selectCacheRunAction(
  lastRun: RunSummary | null,
  startRun: (config: StartRunConfig) => Promise<{ id: string }>,
): SectionAction<Record<string, never>> | null {
  const active =
    lastRun?.status === STATUS_QUEUED || lastRun?.status === STATUS_RUNNING;
  const installing = lastRun?.action === "setup";
  const tearingDown = lastRun?.action === "teardown";
  if (active && installing)
    return {
      label: "Install",
      disabled: true,
      execute: async () => {
        await startRun(buildCacheInstall());
      },
    };
  if (active && tearingDown)
    return {
      label: "Tear down",
      variant: "danger",
      disabled: true,
      execute: async () => {
        await startRun(buildCacheTeardown);
      },
    };
  const install =
    !lastRun ||
    (lastRun.status === STATUS_DONE && tearingDown) ||
    (lastRun.status === STATUS_FAILED && installing);
  const teardown =
    (lastRun?.status === STATUS_DONE && installing) ||
    (lastRun?.status === STATUS_FAILED && tearingDown);
  if (install)
    return {
      label: "Install",
      disabled: active,
      execute: async () => {
        await startRun(buildCacheInstall());
      },
    };
  if (teardown)
    return {
      label: "Tear down",
      variant: "danger",
      disabled: active,
      execute: async () => {
        await startRun(buildCacheTeardown);
      },
    };
  return null;
}
