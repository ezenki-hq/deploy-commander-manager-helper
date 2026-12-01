import React, { useEffect, useRef, useState } from "react";
import {
  STATUS_QUEUED,
  STATUS_RUNNING,
  type Wire,
} from "@ezenki/deploy-commander-installer-interface";
import type {
  RunEventSource,
  RunSummary,
} from "@ezenki/deploy-commander-manager-sdk-core";
import {
  ConfigurationSection,
  LatestRunEvent,
} from "@ezenki/deploy-commander-manager-sdk-react";
import {
  readLastDefaultQueueRun,
  readRunById,
  selectDeploymentAction,
  type DeploymentActionDescriptor,
} from "./deployment-run-state.js";

export interface RunDeploymentSectionProps {
  wire: Wire;
  events: RunEventSource;
  title: string;
  description: string;
  install: DeploymentActionDescriptor;
  teardown: DeploymentActionDescriptor;
  children: React.ReactNode;
}

export function RunDeploymentSection({
  wire,
  events,
  title,
  description,
  install,
  teardown,
  children,
}: RunDeploymentSectionProps) {
  const [lastRun, setLastRun] = useState<RunSummary | null>();
  const [error, setError] = useState<unknown>();
  const [acceptedRunId, setAcceptedRunId] = useState<string>();
  const acceptedRunIdRef = useRef<string | undefined>(undefined);
  const lastRunRef = useRef<RunSummary | null | undefined>(undefined);
  const requestSequence = useRef(0);
  const refreshRef = useRef<(() => void) | undefined>(undefined);
  lastRunRef.current = lastRun;

  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      const request = ++requestSequence.current;
      const acceptedId = acceptedRunIdRef.current;
      try {
        const run = await readLastDefaultQueueRun(wire);
        if (!alive || request !== requestSequence.current) return;
        if (acceptedId !== undefined && run?.id !== acceptedId) {
          const accepted = await readRunById(wire, acceptedId);
          if (!alive || request !== requestSequence.current) return;
          setLastRun(accepted);
        } else {
          setLastRun(run);
          if (run?.id === acceptedId) {
            acceptedRunIdRef.current = undefined;
            setAcceptedRunId(undefined);
          }
        }
        setError(undefined);
      } catch (nextError) {
        if (alive && request === requestSequence.current) setError(nextError);
      }
    };
    refreshRef.current = () => void refresh();
    void refresh();
    const unsubscribe = events.subscribe(undefined, () => void refresh());
    const timer = window.setInterval(() => {
      if (
        lastRunRef.current === undefined ||
        acceptedRunIdRef.current !== undefined ||
        lastRunRef.current?.status === STATUS_QUEUED ||
        lastRunRef.current?.status === STATUS_RUNNING
      )
        void refresh();
    }, 2000);
    return () => {
      alive = false;
      requestSequence.current++;
      refreshRef.current = undefined;
      unsubscribe();
      window.clearInterval(timer);
    };
  }, [wire, events]);

  const start = (descriptor: DeploymentActionDescriptor) => ({
    ...descriptor,
    start: async () => {
      const result = await descriptor.start();
      requestSequence.current++;
      acceptedRunIdRef.current = result.id;
      setAcceptedRunId(result.id);
      refreshRef.current?.();
      return result;
    },
  });

  return (
    <ConfigurationSection<Record<string, never>>
      title={title}
      description={description}
      initialData={{}}
      loading={
        (lastRun === undefined && error === undefined) ||
        acceptedRunId !== undefined
      }
      error={error}
      actions={{}}
      runAction={
        lastRun === undefined
          ? undefined
          : {
              lastRun,
              selectAction: (run) =>
                selectDeploymentAction(run, start(install), start(teardown)),
            }
      }
    >
      {() => (
        <>
          {children}
          <LatestRunEvent source={events} />
        </>
      )}
    </ConfigurationSection>
  );
}
