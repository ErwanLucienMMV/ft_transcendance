import { Component, computed, DestroyRef, effect, inject, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import type { TranslationKey } from './core/i18n/i18n';
import { SessionLifecycle } from './core/auth/session-lifecycle';
import { AuthSession } from './core/auth/auth-session';
import { SocialNotices } from './core/notifications/social-notices';
import { UnreadMessages } from './core/notifications/unread-messages';
import { HeaderLayoutDirective } from './header-layout';
import { Preferences, themeOptions } from './core/preferences/preferences';
import { RealtimeService } from './core/realtime/realtime.service';
import { Badge } from './shared/ui/badge';
import { LanguageSelect } from './shared/ui/language-select';
import { Segmented } from './shared/ui/segmented';
import { ToastHost } from './shared/ui/toasts';
import { UserAvatar } from './shared/user-avatar';

interface SectionLink {
  path: string;
  label: TranslationKey;
}
/** The sections of the header; the second list is for a signed-in player. */
const PUBLIC_LINKS: readonly SectionLink[] = [
  { path: '/play', label: 'app.nav.play' },
  { path: '/puzzle', label: 'app.nav.puzzle' },
  { path: '/live', label: 'app.nav.live' },
  { path: '/leaderboard', label: 'app.nav.leaderboard' },
  { path: '/board', label: 'app.nav.board' },
];
const ACCOUNT_LINKS: readonly SectionLink[] = [
  { path: '/history', label: 'app.nav.history' },
  { path: '/friends', label: 'app.nav.friends' },
  { path: '/messages', label: 'app.nav.messages' },
];

@Component({
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    SocialNotices,
    UserAvatar,
    Badge,
    HeaderLayoutDirective,
    LanguageSelect,
    Segmented,
    ToastHost,
    TranslocoDirective,
  ],
  selector: 'app-root',
  host: { class: 'flex min-h-dvh flex-col' },
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly session = inject(AuthSession);
  protected readonly preferences = inject(Preferences);
  protected readonly unread = inject(UnreadMessages);
  protected readonly themes = computed(themeOptions);
  protected readonly links = computed(() =>
    this.session.user() ? [...PUBLIC_LINKS, ...ACCOUNT_LINKS] : PUBLIC_LINKS,
  );
  private readonly lifecycle = inject(SessionLifecycle);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // Presence (spec §29) counts authenticated sockets, so a signed-in tab keeps one open.
    const realtime = inject(RealtimeService);
    effect(() => {
      if (this.session.authenticated()) untracked(() => realtime.connect());
    });
  }

  signOut(): void {
    const leave = () => {
      if (!this.session.authenticated()) void this.router.navigate(['/login']);
    };
    this.lifecycle
      .signOut()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: leave, error: leave });
  }
}
