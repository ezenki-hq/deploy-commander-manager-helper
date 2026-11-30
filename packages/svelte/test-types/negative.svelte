<script lang="ts">
  import {
    ConfigurationSection,
    RunAction,
  } from "@ezenki/deploy-commander-manager-sdk-svelte";
  import type { SectionActionMap } from "@ezenki/deploy-commander-manager-sdk-svelte";

  interface OtherData {
    identifier: number;
  }
  const actions: SectionActionMap<OtherData> = {
    open: {
      label: "Open",
      execute: ({ data }) => {
        void data.identifier;
      },
    },
  };
</script>

<RunAction
  data={{ name: "x" }}
  lastRun={null}
  selectAction={() => ({
    label: "Bad",
    execute: ({ data }: { data: { other: boolean }; coreActions: undefined }) =>
      data.other,
  })}
/>

<ConfigurationSection
  title="Invalid"
  data={{ name: "Parent" }}
  onDataChange={() => undefined}
  initialData={{ name: "Internal" }}
  {actions}
>
  {#snippet children({ data })}<output>{data.name}</output>{/snippet}
</ConfigurationSection>
