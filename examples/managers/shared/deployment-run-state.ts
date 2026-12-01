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
} from "@ezenki/deploy-commander-manager-sdk-core";

export interface DeploymentActionDescriptor {
  label: string;
  variant?: SectionAction<Record<string, never>>["variant"];
  start(): Promise<{ id: string }>;
}

export async function readLastDefaultQueueRun(
  wire: Wire,
): Promise<RunSummary | null> {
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
    const defaultQueueRun = page.items.find(
      (run) => run.sub_queue === undefined,
    );
    if (defaultQueueRun) return defaultQueueRun;
    if (!page.items.length && offset < total)
      throw new TypeError("Run history stopped before its reported total");
    offset += page.items.length;
  }
  return null;
}

export async function readRunById(
  wire: Wire,
  runId: string,
): Promise<RunSummary> {
  const result = await RPC.SetupCheckedRPCCaller(wire).getRun(runId);
  if (result.run.id !== runId)
    throw new TypeError("Run lookup returned a different ID");
  if (result.run.sub_queue !== undefined)
    throw new TypeError("Run lookup returned a different queue");
  return result.run;
}

export function selectDeploymentAction(
  lastRun: RunSummary | null,
  install: DeploymentActionDescriptor,
  teardown: DeploymentActionDescriptor,
): SectionAction<Record<string, never>> | null {
  const active =
    lastRun?.status === STATUS_QUEUED || lastRun?.status === STATUS_RUNNING;
  const installing = lastRun?.action === "setup";
  const tearingDown = lastRun?.action === "teardown";
  let descriptor: DeploymentActionDescriptor | undefined;
  if (active && installing) descriptor = install;
  else if (active && tearingDown) descriptor = teardown;
  else if (
    !lastRun ||
    (lastRun.status === STATUS_DONE && tearingDown) ||
    (lastRun.status === STATUS_FAILED && installing)
  )
    descriptor = install;
  else if (
    (lastRun.status === STATUS_DONE && installing) ||
    (lastRun.status === STATUS_FAILED && tearingDown)
  )
    descriptor = teardown;
  if (!descriptor) return null;
  return {
    label: descriptor.label,
    ...(descriptor.variant ? { variant: descriptor.variant } : {}),
    ...(active ? { disabled: true } : {}),
    execute: async () => {
      await descriptor!.start();
    },
  };
}
