import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from "@angular/core";
import type { CoreActions } from "@ezenki/deploy-commander-manager-sdk-core";
import { composeSectionActions } from "@ezenki/deploy-commander-manager-sdk-core/configuration";
import type { RunActionOptions } from "@ezenki/deploy-commander-manager-sdk-core/configuration";
import { SectionActions } from "./section-actions.component.js";

@Component({
  selector: "dcmsdk-run-action",
  standalone: true,
  imports: [SectionActions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (actions(); as actions) {
    <dcmsdk-section-actions
      [data]="data()"
      [actions]="actions"
      [coreActions]="coreActions()"
      [readOnly]="readOnly()"
      [disabled]="disabled()"
    />
  }`,
})
export class RunAction<TData extends object> {
  readonly data = input.required<TData>();
  readonly lastRun = input.required<RunActionOptions<TData>["lastRun"]>();
  readonly selectAction =
    input.required<RunActionOptions<TData>["selectAction"]>();
  readonly coreActions = input<CoreActions>();
  readonly readOnly = input(false);
  readonly disabled = input(false);
  readonly actions = computed(() =>
    composeSectionActions(undefined, {
      lastRun: this.lastRun(),
      selectAction: this.selectAction(),
    }),
  );
}
