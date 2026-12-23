import { Component, computed, input } from '@angular/core';
import { LevelProgress, levelShare } from '../features/progression/progression-api';
import { TranslocoDirective } from '@jsverse/transloco';

/** The player's level, and how far they are towards the next one. */
@Component({
  selector: 'app-level-bar',
  imports: [TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <div class="flex justify-between gap-3 tabular-nums">
        <strong class="font-display text-accent">{{
          t('shared.level.title', { level: progress().level })
        }}</strong>
        <span class="text-sm text-muted"
          >{{ progress().xp }} / {{ progress().nextLevelXp }} XP</span
        >
      </div>
      <div
        class="h-2.5 overflow-hidden rounded-full bg-field"
        role="progressbar"
        [attr.aria-label]="t('shared.level.progress', { level: progress().level + 1 })"
        [attr.aria-valuemin]="progress().levelXp"
        [attr.aria-valuemax]="progress().nextLevelXp"
        [attr.aria-valuenow]="progress().xp"
        [attr.aria-valuetext]="
          t('shared.level.remaining', { xp: remaining(), level: progress().level + 1 })
        "
      >
        <span
          class="block h-full rounded-[inherit] bg-accent transition-[width] duration-400 ease-[ease]"
          [style.width.%]="percent()"
        ></span>
      </div>
      <small class="text-sm text-muted">{{
        t('shared.level.remaining', { xp: remaining(), level: progress().level + 1 })
      }}</small>
    </ng-container>
  `,
  host: { class: 'grid gap-1.5' },
})
export class LevelBar {
  readonly progress = input.required<LevelProgress>();
  readonly percent = computed(() => Math.round(levelShare(this.progress()) * 100));
  readonly remaining = computed(() =>
    Math.max(0, this.progress().nextLevelXp - this.progress().xp),
  );
}
