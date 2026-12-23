import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/**
 * Asks before an action that cannot be undone. A modal `<dialog>`: focus moves into it,
 * Escape cancels, and focus returns to the button that opened it.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [TranslocoPipe],
  template: `
    <dialog
      #dialog
      class="w-[min(440px,calc(100vw-32px))] rounded-lg border border-border-strong bg-surface p-6 text-text shadow-dialog backdrop:bg-scrim"
      [attr.aria-labelledby]="id + '-title'"
      [attr.aria-describedby]="id + '-body'"
      (close)="closed()"
    >
      <h2 class="mb-2 text-[19px]" [id]="id + '-title'">{{ heading() }}</h2>
      <div class="text-muted" [id]="id + '-body'"><ng-content /></div>
      <div class="mt-5 flex flex-wrap justify-end gap-2.5">
        <button type="button" class="button secondary" autofocus (click)="answer(false)">
          {{ cancelLabel() ?? ('common.cancel' | transloco) }}
        </button>
        <button type="button" [class.danger]="tone() === 'danger'" (click)="answer(true)">
          {{ confirmLabel() ?? ('common.confirm' | transloco) }}
        </button>
      </div>
    </dialog>
  `,
})
export class ConfirmDialog {
  private static next = 0;
  readonly id = `confirm-${++ConfirmDialog.next}`;
  readonly heading = input.required<string>();
  /** Default: "Confirm" and "Cancel" in the language shown. */
  readonly confirmLabel = input<string | null>(null);
  readonly cancelLabel = input<string | null>(null);
  readonly tone = input<'danger' | 'default'>('default');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open) return;
    dialog.returnValue = '';
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  /** Closes with the player's answer; callers may also answer, e.g. when the subject vanished. */
  answer(confirm: boolean): void {
    const dialog = this.dialog().nativeElement;
    if (!dialog.open) return;
    // Escape closes with an empty value: a cancel too.
    if (typeof dialog.close === 'function') dialog.close(confirm ? 'confirm' : 'cancel');
    else {
      dialog.returnValue = confirm ? 'confirm' : 'cancel';
      dialog.removeAttribute('open');
      this.closed();
    }
  }

  protected closed(): void {
    if (this.dialog().nativeElement.returnValue === 'confirm') this.confirmed.emit();
    else this.cancelled.emit();
  }
}
