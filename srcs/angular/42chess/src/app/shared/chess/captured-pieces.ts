import { Component, computed, input } from '@angular/core';
import { material, parseFen, PieceType } from './chess-rules';
import { tr } from '../../core/i18n/i18n';

const NAMES = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
} as const satisfies Record<PieceType, string>;

/** The pieces one side has taken, and its material lead ("+2") when it has one. */
@Component({
  selector: 'app-captured-pieces',
  template: `
    @if (taken().length || lead() > 0) {
      <span
        class="inline-flex min-h-4.5 flex-wrap items-center text-xs font-semibold text-muted"
        [attr.aria-label]="spoken()"
      >
        @for (piece of taken(); track $index) {
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            class="-mr-[5px] size-4.5 fill-current"
            [class]="
              color() === 'BLACK'
                ? 'stroke-piece-white-line stroke-2 text-piece-white'
                : 'stroke-piece-black-line stroke-[1.2] text-piece-black'
            "
          >
            <use [attr.href]="'/chess-pieces.svg#' + piece" />
          </svg>
        }
        @if (lead() > 0) {
          <span class="ml-[9px]" aria-hidden="true">+{{ lead() }}</span>
        }
      </span>
    }
  `,
})
export class CapturedPieces {
  readonly fen = input.required<string>();
  /** The side whose captures are shown. */
  readonly color = input.required<'WHITE' | 'BLACK'>();
  private readonly material = computed(() => {
    try {
      return material(parseFen(this.fen()));
    } catch {
      return null;
    }
  });
  readonly taken = computed(() =>
    (this.material()?.captured[this.color() === 'WHITE' ? 'w' : 'b'] ?? []).map(
      (type) => NAMES[type],
    ),
  );
  readonly lead = computed(() => {
    const balance = this.material()?.balance ?? 0;
    return this.color() === 'WHITE' ? balance : -balance;
  });
  readonly spoken = computed(() => {
    const list = this.taken();
    const text = list.length
      ? tr('chess.captured.list', {
          pieces: list.map((name) => tr(`chess.pieces.${name}`)).join(', '),
        })
      : tr('chess.captured.none');
    return this.lead() > 0 ? tr('chess.captured.ahead', { text, lead: this.lead() }) : text;
  });
}
