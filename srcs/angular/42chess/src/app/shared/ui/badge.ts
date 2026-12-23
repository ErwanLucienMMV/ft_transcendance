import { Component, computed, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-border-strong bg-field text-muted',
  accent: 'border-accent bg-accent text-accent-ink',
  success: 'border-success-border bg-success-bg text-success',
  warning: 'border-warning text-warning',
  danger: 'border-error-border bg-error-bg text-error',
};

/** A short label or a count, such as "Rated", "Bot" or the number of unread messages. */
@Component({
  selector: 'app-badge',
  template: `<ng-content />`,
  host: {
    class:
      'inline-flex h-5 min-w-5 items-center justify-center gap-1 rounded-full border px-[7px] text-xs leading-none font-semibold whitespace-nowrap tabular-nums',
    '[class]': 'toneClasses()',
    '[attr.data-tone]': 'tone()',
  },
})
export class Badge {
  readonly tone = input<BadgeTone>('neutral');
  readonly toneClasses = computed(() => TONE_CLASSES[this.tone()]);
}
