<script lang="ts">
  import { onDestroy } from "svelte";
  import { formatRunEvent } from "@ezenki/deploy-commander-manager-sdk-core";
  import type { RunEventSource } from "@ezenki/deploy-commander-manager-sdk-core";
  let {
    source,
    queue,
    className = "",
  }: { source: RunEventSource; queue?: string; className?: string } = $props();
  let event = $state<ReturnType<RunEventSource["getLatestEvent"]>>();
  let unsubscribe: (() => void) | undefined;
  $effect(() => {
    unsubscribe?.();
    event = source.getLatestEvent(queue);
    unsubscribe = source.subscribe(queue, () => {
      event = source.getLatestEvent(queue);
    });
    return () => unsubscribe?.();
  });
  onDestroy(() => unsubscribe?.());
</script>

{#if event}<div
    class={`dcmsdk-status dcmsdk-status-success ${className}`}
    role="status"
    aria-live="polite"
  >
    {formatRunEvent(event)}
  </div>{/if}
