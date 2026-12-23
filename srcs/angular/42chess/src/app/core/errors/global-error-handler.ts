import { ErrorHandler, inject, Injectable } from '@angular/core';
import { ErrorState } from './error-state';

/**
 * What browsers report when a resize observer changes the layout, as the header does when the
 * window gets narrower. The new sizes come with the next frame: nothing failed.
 */
const RESIZE_NOTICE = 'ResizeObserver loop';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly errors = inject(ErrorState);

  handleError(error: unknown): void {
    if (error instanceof Error && error.message.includes(RESIZE_NOTICE)) return;
    console.error(error);
    this.errors.reportUnexpected();
  }
}
