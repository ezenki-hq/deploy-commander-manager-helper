<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { formatRunEvent } from "@ezenki/deploy-commander-manager-sdk-core";
import type { RunEventSource } from "@ezenki/deploy-commander-manager-sdk-core";
const props = defineProps<{
  source: RunEventSource;
  queue?: string;
  className?: string;
}>();
const version = ref(0);
let unsubscribe: (() => void) | undefined;
function connect() {
  unsubscribe?.();
  unsubscribe = props.source.subscribe(props.queue, () => version.value++);
}
onMounted(connect);
watch(() => [props.source, props.queue], connect);
onBeforeUnmount(() => unsubscribe?.());
</script>
<template>
  <div
    v-if="(version, props.source.getLatestEvent(props.queue))"
    class="dcmsdk-status dcmsdk-status-success"
    role="status"
    aria-live="polite"
  >
    {{ formatRunEvent(props.source.getLatestEvent(props.queue)!) }}
  </div>
</template>
