import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import type { Tone } from './alert';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon, IconName } from './icon';

export interface Toast {
  id: number;
  tone: Tone;
  text: string;
  /** Toasts with the same key replace each other instead of piling up. */
  key: string;
  link?: { label: string; path: string };
}
export interface ToastOptions {
  tone?: Tone;
  key?: string;
  /** Milliseconds before it goes away by itself; 0 keeps it until dismissed. */
  duration?: number;
  link?: Toast['link'];
}

const MAX_TOASTS = 4;
const DEFAULT_DURATION_MS = 6000;
const TONE_ICONS: Record<Tone, IconName> = {
  error: 'alert',
  warning: 'alert',
  success: 'check',
  info: 'info',
};
const TONE_CLASSES: Record<Tone, string> = {
  error: 'text-error',
  warning: 'text-warning',
  success: 'text-accent',
  info: '',
};

/** Short messages that come and go: a failed request, a copied link, a saved setting. */
@Injectable({ providedIn: 'root' })
export class Toasts {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private next = 0;
  readonly items = signal<Toast[]>([]);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach((timer) => clearTimeout(timer)));
  }

  show(text: string, options: ToastOptions = {}): void {
    const { tone = 'info', key = text, duration = DEFAULT_DURATION_MS, link } = options;
    for (const old of this.items().filter((toast) => toast.key === key)) this.dismiss(old.id);
    while (this.items().length >= MAX_TOASTS) this.dismiss(this.items()[0].id);
    const toast: Toast = { id: ++this.next, tone, text, key, ...(link ? { link } : {}) };
    this.items.update((list) => [...list, toast]);
    if (duration > 0 && this.browser)
      this.timers.set(
        toast.id,
        setTimeout(() => this.dismiss(toast.id), duration),
      );
  }

  error(text: string, options: Omit<ToastOptions, 'tone'> = {}): void {
    this.show(text, { duration: 8000, ...options, tone: 'error' });
  }

  success(text: string, options: Omit<ToastOptions, 'tone'> = {}): void {
    this.show(text, { ...options, tone: 'success' });
  }

  dismiss(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this.items.update((list) => list.filter((toast) => toast.id !== id));
  }

  /** Clears every toast, or those of one tone. */
  clear(tone?: Tone): void {
    for (const toast of this.items()) if (!tone || toast.tone === tone) this.dismiss(toast.id);
  }
}

/**
 * Where toasts appear, under the header on the right. Errors interrupt screen readers, the
 * others wait. An error belongs to the page it happened on: changing page clears it.
 */
@Component({
  selector: 'app-toasts',
  imports: [Icon, RouterLink, TranslocoPipe],
  template: `
    <div
      class="pointer-events-none fixed top-[calc(var(--header-offset,var(--header-height))+12px)] right-4 z-60 grid w-[min(380px,calc(100vw-32px))] gap-2.5"
    >
      @for (toast of toasts.items(); track toast.id) {
        <div
          class="toast pointer-events-auto grid animate-enter grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2.5 rounded border bg-surface-raised py-3 pr-2 pl-3.5 shadow-overlay motion-reduce:animate-none"
          [class]="toast.tone === 'error' ? 'border-error-border' : 'border-border-strong'"
          [attr.data-tone]="toast.tone"
          [attr.role]="toast.tone === 'error' ? 'alert' : 'status'"
        >
          <app-icon class="mt-0.5" [class]="tone(toast)" [name]="icon(toast)" />
          <p class="m-0 text-md">
            {{ toast.text }}
            @if (toast.link; as link) {
              <a class="ml-1" [routerLink]="link.path">{{ link.label }}</a>
            }
          </p>
          <button
            type="button"
            class="ghost small min-h-7 px-1.5 py-1"
            [attr.aria-label]="'common.dismiss' | transloco"
            (click)="toasts.dismiss(toast.id)"
          >
            <app-icon name="close" />
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastHost {
  readonly toasts = inject(Toasts);

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.toasts.clear('error'));
  }

  icon(toast: Toast): IconName {
    return TONE_ICONS[toast.tone];
  }

  tone(toast: Toast): string {
    return TONE_CLASSES[toast.tone];
  }
}
