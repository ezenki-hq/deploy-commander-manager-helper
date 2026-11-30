<script lang="ts" generics="TData extends object">
  import { composeSectionActions } from "@ezenki/deploy-commander-manager-sdk-core/configuration";
  import type {
    RunActionOptions,
    SectionActionsProps,
  } from "@ezenki/deploy-commander-manager-sdk-core/configuration";
  import SectionActions from "./SectionActions.svelte";
  let props: Omit<SectionActionsProps<TData>, "actions"> &
    RunActionOptions<TData> = $props();
  let actions = $derived(composeSectionActions(undefined, props));
</script>

{#if actions}<SectionActions
    data={props.data}
    {actions}
    coreActions={props.coreActions}
    readOnly={props.readOnly}
    disabled={props.disabled}
  />{/if}
