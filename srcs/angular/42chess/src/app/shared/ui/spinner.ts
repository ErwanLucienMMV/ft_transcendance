import { Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/** Something is loading; the label is read out and may be shown beside the ring. */
@Component({
  selector: 'app-spinner',
  imports: [TranslocoPipe],
  template: `<span
      class="size-4.5 animate-spin rounded-full border-2 border-border-strong border-t-accent motion-reduce:[animation-duration:2.4s]"
      aria-hidden="true"
    ></span
    ><span [class.sr-only]="!showLabel()">{{ label() ?? ('common.loading' | transloco) }}</span>`,
  host: { class: 'inline-flex items-center gap-2.5 text-muted', role: 'status' },
})
export class Spinner {
  /** Default: "Loading…" in the language shown. */
  readonly label = input<string | null>(null);
  readonly showLabel = input(false);
}
