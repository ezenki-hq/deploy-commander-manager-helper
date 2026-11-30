import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  signal,
} from "@angular/core";
import { formatRunEvent } from "@ezenki/deploy-commander-manager-sdk-core";
import type { RunEventSource } from "@ezenki/deploy-commander-manager-sdk-core";

@Component({
  selector: "dcmsdk-latest-run-event",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (text()) {
    <div
      class="dcmsdk-status dcmsdk-status-success"
      role="status"
      aria-live="polite"
    >
      {{ text() }}
    </div>
  }`,
})
export class LatestRunEvent {
  readonly source = input.required<RunEventSource>();
  readonly queue = input<string>();
  private readonly revision = signal(0);
  readonly text = computed(() => {
    this.revision();
    const event = this.source().getLatestEvent(this.queue());
    return event ? formatRunEvent(event) : "";
  });
  constructor() {
    effect((onCleanup) => {
      const unsubscribe = this.source().subscribe(this.queue(), () =>
        this.revision.update((value) => value + 1),
      );
      onCleanup(unsubscribe);
    });
  }
}
