import React, { useEffect, useRef, useState } from "react";
import {
  STATUS_QUEUED,
  STATUS_RUNNING,
  type Wire,
} from "@ezenki/deploy-commander-installer-interface";
import {
  createCoreActions,
  type RunSummary,
} from "@ezenki/deploy-commander-manager-sdk-core";
import {
  ConfigurationSection,
  LatestRunEvent,
} from "@ezenki/deploy-commander-manager-sdk-react";
import type { RunEventSource } from "@ezenki/deploy-commander-manager-sdk-core";
import {
  readCacheLastRun,
  readCacheRunById,
  selectCacheRunAction,
} from "./run-state.js";

export function CacheDeploymentSection({
  wire,
  events,
}: {
  wire: Wire;
  events: RunEventSource;
}) {
  const [lastRun, setLastRun] = useState<RunSummary | null>();
  const [error, setError] = useState<unknown>();
  const [acceptedRunId, setAcceptedRunId] = useState<string>();
  const acceptedRunIdRef = useRef<string | undefined>(undefined);
  const lastRunRef = useRef<RunSummary | null | undefined>(undefined);
  const requestSequence = useRef(0);
  const refreshRef = useRef<(() => void) | undefined>(undefined);
  lastRunRef.current = lastRun;
  const actions = createCoreActions(wire);
  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      const request = ++requestSequence.current;
      const acceptedId = acceptedRunIdRef.current;
      try {
        const run = await readCacheLastRun(wire);
        if (!alive || request !== requestSequence.current) return;
        if (acceptedId !== undefined && run?.id !== acceptedId) {
          const accepted = await readCacheRunById(wire, acceptedId);
          if (!alive || request !== requestSequence.current) return;
          setLastRun(accepted);
          acceptedRunIdRef.current = undefined;
          setAcceptedRunId(undefined);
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
    const unsubscribe = events.subscribe(undefined, () => {
      void refresh();
    });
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
  return (
    <ConfigurationSection
      title="Dumb Cache"
      description="Install or remove the in-memory cache resource."
      initialData={{}}
      loading={
        (lastRun === undefined && error === undefined) ||
        acceptedRunId !== undefined
      }
      error={error}
      runAction={
        lastRun === undefined
          ? undefined
          : {
              lastRun,
              selectAction: (run) =>
                selectCacheRunAction(run, async (config) => {
                  const started = await actions.startRun(config);
                  requestSequence.current++;
                  acceptedRunIdRef.current = started.id;
                  setAcceptedRunId(started.id);
                  refreshRef.current?.();
                  return started;
                }),
            }
      }
      coreActions={actions}
    >
      {() => (
        <>
          <p>Cache runs through Deploy Commander.</p>
          <LatestRunEvent source={events} />
        </>
      )}
    </ConfigurationSection>
  );
}
