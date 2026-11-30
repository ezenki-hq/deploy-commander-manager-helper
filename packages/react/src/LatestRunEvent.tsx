import { useEffect, useState } from "react";
import { formatRunEvent } from "@ezenki/deploy-commander-manager-sdk-core";
import type { RunEventSource } from "@ezenki/deploy-commander-manager-sdk-core";

export interface LatestRunEventProps {
  source: RunEventSource;
  queue?: string;
  className?: string;
}

export function LatestRunEvent({
  source,
  queue,
  className = "",
}: LatestRunEventProps) {
  const [, refresh] = useState(0);
  useEffect(
    () => source.subscribe(queue, () => refresh((value) => value + 1)),
    [source, queue],
  );
  const event = source.getLatestEvent(queue);
  if (!event) return null;
  return (
    <div
      className={`dcmsdk-status dcmsdk-status-success${className ? ` ${className}` : ""}`}
      role="status"
      aria-live="polite"
    >
      {formatRunEvent(event)}
    </div>
  );
}
