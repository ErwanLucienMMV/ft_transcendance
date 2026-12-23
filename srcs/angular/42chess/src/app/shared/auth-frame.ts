import { Component, input } from '@angular/core';
import { ChessArtwork } from './chess-artwork';
import { TranslocoDirective } from '@jsverse/transloco';
import type { TranslationKey } from '../core/i18n/i18n';

/** Card used by the sign-in pages, with a board beside it on wide screens. */
@Component({
  selector: 'app-auth-frame',
  imports: [TranslocoDirective, ChessArtwork],
  template: `
    <ng-container *transloco="let t">
      <div
        class="grid min-h-[calc(100dvh-var(--header-height)-80px)] justify-items-center py-14 max-[701px]:py-7"
        [class]="
          aside()
            ? 'mx-auto max-w-page grid-cols-[minmax(0,1fr)_440px] items-center gap-16 px-(--gutter) max-[901px]:grid-cols-1'
            : 'grid-cols-1 items-start px-5 max-[701px]:px-4'
        "
      >
        @if (aside()) {
          <aside
            class="grid max-w-[460px] gap-5.5 justify-self-center max-[901px]:hidden"
            aria-hidden="true"
          >
            <div class="rounded-xl border border-border bg-surface bg-glow p-3 shadow-card">
              <app-chess-artwork class="overflow-hidden rounded-control" />
            </div>
            <p class="m-0 font-display text-[32px] leading-[1.1] font-bold tracking-[-0.03em]">
              {{ t('home.frame.quoteStart') }}
              <span class="text-accent">{{ t('home.frame.quoteAccent') }}</span>
            </p>
            <ul class="m-0 grid list-none gap-2.5 p-0 text-muted">
              @for (line of offers; track line) {
                <li
                  class="flex items-center gap-2.5 before:size-[7px] before:flex-none before:rounded-[1px] before:bg-accent"
                >
                  {{ t(line) }}
                </li>
              }
            </ul>
          </aside>
        }
        <section class="auth-card">
          <span
            class="mb-5.5 grid size-11 place-items-center rounded bg-accent text-accent-ink"
            aria-hidden="true"
            ><svg class="h-7.5 w-7 fill-current" viewBox="0 0 64 64">
              <use href="/chess-pieces.svg#knight" /></svg
          ></span>
          <ng-content />
        </section>
      </div>
    </ng-container>
  `,
})
export class AuthFrame {
  /** False for pages that are not about the account, such as the not-found page. */
  readonly aside = input(true);
  readonly offers = [
    'home.frame.rated',
    'home.frame.computer',
    'home.frame.puzzle',
  ] as const satisfies readonly TranslationKey[];
}
