import { Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon, IconName } from './icon';

export type Tone = 'error' | 'warning' | 'success' | 'info';
const TONE_ICONS: Record<Tone, IconName> = {
  error: 'alert',
  warning: 'alert',
  success: 'check',
  info: 'info',
};
const TONE_CLASSES: Record<Tone, string> = {
  error: 'border-error-border bg-error-bg text-error',
  warning: 'border-warning-border bg-warning-bg text-warning',
  success: 'border-success-border bg-success-bg text-success',
  info: 'border-info-border bg-info-bg text-muted',
};

/**
 * A message about the page: an error or a warning interrupts screen readers (`alert`), a
 * success or a note waits for them (`status`). The content is projected, actions included.
 */
@Component({
  selector: 'app-alert',
  imports: [Icon, TranslocoPipe],
  template: `
    <app-icon class="mt-[3px]" [name]="icon()" />
    <div class="grid justify-items-start gap-2 text-text [&_p]:m-0">
      @if (heading(); as text) {
        <strong [class.text-error]="tone() === 'error'">{{ text }}</strong>
      }
      <ng-content />
    </div>
    @if (dismissible()) {
      <button
        type="button"
        class="ghost small min-h-7 px-1.5 py-1"
        [attr.aria-label]="'common.dismiss' | transloco"
        (click)="dismissed.emit()"
      >
        <app-icon name="close" />
      </button>
    }
  `,
  host: {
    class:
      'grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2.5 rounded border px-4 py-3',
    '[class]': 'toneClasses()',
    '[attr.data-tone]': 'tone()',
    '[attr.role]': "tone() === 'error' || tone() === 'warning' ? 'alert' : 'status'",
  },
})
export class Alert {
  readonly tone = input<Tone>('error');
  readonly heading = input<string | null>(null);
  readonly dismissible = input(false);
  readonly dismissed = output<void>();
  readonly icon = computed(() => TONE_ICONS[this.tone()]);
  readonly toneClasses = computed(() => TONE_CLASSES[this.tone()]);
}
