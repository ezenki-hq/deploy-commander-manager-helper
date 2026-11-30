<script lang="ts">
  import type { RunSummary } from "@ezenki/deploy-commander-manager-sdk-core";
  import type { SectionActionMap } from "@ezenki/deploy-commander-manager-sdk-core/configuration";
  import ConfigurationSection from "../src/ConfigurationSection.svelte";

  let lastRun = $state<RunSummary | null>(null);
  let received = $state("");
  const actions: SectionActionMap<{ name: string }> = {
    inspect: { label: "Inspect", execute() {} },
  };
  function selectAction(run: RunSummary | null) {
    return {
      label: run ? "Tear down" : "Install",
      execute: ({ data }: { data: { name: string } }) => {
        received = data.name;
      },
    };
  }
</script>

<ConfigurationSection
  title="Cache"
  initialData={{ name: "Dumb Cache" }}
  {actions}
  runAction={{ lastRun, selectAction }}
>
  {#snippet children({ data })}<p>{data.name}</p>{/snippet}
</ConfigurationSection>
<button
  onclick={() => {
    lastRun = { action: "setup", status: 2 } as RunSummary;
  }}
>
  Advance run
</button>
<output>{received}</output>
