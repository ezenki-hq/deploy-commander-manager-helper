<script setup lang="ts" generic="TData extends object">
import { computed } from "vue";
import { composeSectionActions } from "@ezenki/deploy-commander-manager-sdk-core/configuration";
import SectionActions from "./SectionActions.vue";
import type {
  RunActionOptions,
  SectionActionsProps,
} from "@ezenki/deploy-commander-manager-sdk-core/configuration";
const props = defineProps<
  Omit<SectionActionsProps<TData>, "actions"> & RunActionOptions<TData>
>();
const actions = computed(() => composeSectionActions(undefined, props));
</script>
<template>
  <SectionActions
    v-if="actions"
    :data="props.data"
    :actions="actions"
    :core-actions="props.coreActions"
    :read-only="props.readOnly"
    :disabled="props.disabled"
  />
</template>
