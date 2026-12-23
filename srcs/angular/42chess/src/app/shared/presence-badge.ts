import { Component, computed, input } from '@angular/core';
import type { PresenceStatus } from '../features/social/users-api';
import { tr } from '../core/i18n/i18n';

const DOT_CLASSES: Record<PresenceStatus, string> = {
  ONLINE: 'bg-accent',
  IN_GAME: 'bg-in-game',
  OFFLINE: 'bg-border',
};

/** Coloured dot plus a word, so the state never relies on colour alone. */
@Component({
  selector: 'app-presence-badge',
  template: `<span class="size-2 rounded-full" [class]="dot()" aria-hidden="true"></span
    >{{ label() }}`,
  host: {
    class: 'inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-muted',
    '[attr.data-status]': 'status()',
  },
})
export class PresenceBadge {
  readonly status = input.required<PresenceStatus>();
  readonly dot = computed(() => DOT_CLASSES[this.status()]);
  readonly label = computed(() => tr(`shared.presence.${this.status()}`));
}
