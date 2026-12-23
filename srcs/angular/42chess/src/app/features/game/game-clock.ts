import { Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { tr } from '../../core/i18n/i18n';

export const LOW_TIME_MS = 10_000;

/** Formats a clock; under ten seconds tenths matter, so they are shown unless turned off. */
export function formatClock(ms: number, tenths = true): string {
  const safe = Math.max(0, ms);
  const minutes = Math.floor(safe / 60_000);
  const seconds = Math.floor((safe % 60_000) / 1000);
  const base = `${minutes}:${String(seconds).padStart(2, '0')}`;
  return tenths && safe < 10_000 ? `${base}.${Math.floor((safe % 1000) / 100)}` : base;
}

@Component({
  selector: 'app-game-clock',
  imports: [TranslocoPipe],
  template: `
    <div
      class="min-w-[6.5ch] rounded-sm border px-3 py-[5px] text-right font-display text-[22px] leading-[1.2] font-semibold tabular-nums"
      [class]="tone()"
      [class.running]="running()"
      [class.low]="low()"
      role="timer"
      [attr.aria-label]="'game.clock' | transloco: { side: label(), time: spoken() }"
    >
      {{ text() }}
    </div>
  `,
})
export class GameClock {
  /** Remaining milliseconds, or null when the server has no clock for this game. */
  readonly remaining = input.required<number | null>();
  readonly running = input(false);
  readonly label = input.required<string>();

  readonly text = computed(() => {
    const ms = this.remaining();
    return ms === null ? '--:--' : formatClock(ms);
  });
  /** Under ten seconds the clock turns red, whoever is to move. */
  readonly low = computed(() => (this.remaining() ?? Infinity) < LOW_TIME_MS);
  readonly tone = computed(() => {
    if (this.running())
      return this.low()
        ? 'border-error bg-error text-danger-ink'
        : 'border-accent bg-accent text-accent-ink';
    return this.low()
      ? 'border-error-border bg-field text-error'
      : 'border-border bg-field text-muted';
  });
  readonly spoken = computed(() => {
    const ms = this.remaining();
    if (ms === null) return tr('game.noClock');
    const total = Math.ceil(Math.max(0, ms) / 1000);
    return tr('game.clockTime', { minutes: Math.floor(total / 60), seconds: total % 60 });
  });
}
