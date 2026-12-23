import { Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/** An illustrative opening position, independent of the live game controller. */
@Component({
  selector: 'app-chess-artwork',
  imports: [TranslocoPipe],
  template: `
    <div
      class="grid aspect-square grid-cols-8 grid-rows-8 overflow-hidden rounded-[3px]"
      role="img"
      [attr.aria-label]="'chess.board.artwork' | transloco"
    >
      @for (rank of position; track $index; let row = $index) {
        @for (piece of rank; track $index; let column = $index) {
          <span
            class="grid min-h-0 min-w-0 place-items-center"
            [class]="(row + column) % 2 ? 'bg-square-dark' : 'bg-square-light'"
          >
            @if (piece !== '.') {
              <svg
                viewBox="0 0 64 64"
                aria-hidden="true"
                stroke-linejoin="round"
                class="block size-[89%] fill-current"
                [class]="
                  piece === piece.toUpperCase()
                    ? 'stroke-piece-white-line stroke-[1.8] text-piece-white'
                    : 'stroke-piece-black-line stroke-[1.1] text-piece-black'
                "
              >
                <use [attr.href]="'/chess-pieces.svg#' + names[piece.toLowerCase()]" />
              </svg>
            }
          </span>
        }
      }
    </div>
  `,
  host: { class: 'block' },
})
export class ChessArtwork {
  readonly position = [
    'rnbqkbnr',
    'pppppppp',
    '........',
    '........',
    '........',
    '........',
    'PPPPPPPP',
    'RNBQKBNR',
  ].map((rank) => [...rank]);
  readonly names: Record<string, string> = {
    p: 'pawn',
    r: 'rook',
    n: 'knight',
    b: 'bishop',
    q: 'queen',
    k: 'king',
  };
}
