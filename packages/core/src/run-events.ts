export interface RunEventSnapshot {
  run_id: string;
  seq?: number;
  phase?: string;
  status?: number;
  message?: string;
}

/** Structural form of installer-interface events, kept dependency-free in core. */
export type RunEventInput =
  | { eventType: "run-start"; data: { id: string } }
  | {
      eventType: "run-update";
      data:
        | { type: "event"; payload: RunEventSnapshot }
        | { type: "log"; payload: unknown };
    };

export interface RunEventSource {
  receive(event: RunEventInput): Promise<void>;
  getLatestEvent(queue?: string): RunEventSnapshot | undefined;
  subscribe(queue: string | undefined, onChange: () => void): () => void;
}

export function createRunEventSource(
  lookupRun: (runId: string) => Promise<{ id: string; sub_queue?: string }>,
): RunEventSource {
  const latest = new Map<string | undefined, RunEventSnapshot>();
  const listeners = new Map<string | undefined, Set<() => void>>();
  const queues = new Map<string, string | undefined>();
  const pending = new Map<string, Promise<string | undefined>>();
  const sequences = new Map<string, number>();
  const queueOrders = new Map<string | undefined, number>();
  let arrivalOrder = 0;
  async function queueFor(id: string): Promise<string | undefined> {
    if (queues.has(id)) return queues.get(id);
    let request = pending.get(id);
    if (!request) {
      request = lookupRun(id)
        .then((run) => {
          if (run.id !== id)
            throw new Error("Run lookup returned a different ID");
          queues.set(id, run.sub_queue);
          return run.sub_queue;
        })
        .finally(() => pending.delete(id));
      pending.set(id, request);
    }
    return request;
  }
  return {
    async receive(event) {
      const order = ++arrivalOrder;
      if (event.eventType === "run-start") {
        try {
          const queue = await queueFor(event.data.id);
          listeners.get(queue)?.forEach((listener) => listener());
        } catch {
          /* Failed lookups are retried by the next event for this run. */
        }
        return;
      }
      if (event.data.type !== "event") return;
      const runId = event.data.payload.run_id;
      try {
        const queue = await queueFor(runId);
        const item = event.data.payload;
        if (order < (queueOrders.get(queue) ?? 0)) return;
        const seq = item.seq;
        if (seq !== undefined && seq <= (sequences.get(runId) ?? -1)) return;
        if (seq !== undefined) sequences.set(runId, seq);
        latest.set(queue, item);
        queueOrders.set(queue, order);
        listeners.get(queue)?.forEach((listener) => listener());
      } catch {
        /* Failed lookups are retried by the next event for this run. */
      }
    },
    getLatestEvent: (queue) => latest.get(queue),
    subscribe(queue, onChange) {
      const set = listeners.get(queue) ?? new Set();
      set.add(onChange);
      listeners.set(queue, set);
      return () => set.delete(onChange);
    },
  };
}

export function formatRunEvent(event: RunEventSnapshot): string {
  return (
    event.message?.trim() ||
    event.phase ||
    (event.status === undefined
      ? "Run event received"
      : `Run status ${event.status}`)
  );
}
