import { Directive } from '@angular/core';

/**
 * A radio button drawn as a card: a `<label>` around the hidden input, a `<strong>` name and
 * a `<span>` note. The card lights up when its input is checked.
 */
@Directive({
  selector: 'label[appChoiceCard]',
  host: {
    class:
      'choice relative grid cursor-pointer content-start gap-0.5 rounded border px-3.5 py-3 max-[341px]:px-2.5 ' +
      'border-border-strong bg-field hover:bg-field-hover ' +
      'has-checked:border-accent has-checked:bg-accent-soft has-checked:inset-ring ' +
      'has-checked:inset-ring-accent has-checked:[&>strong]:text-accent ' +
      'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ' +
      '[&>input]:absolute [&>input]:size-px [&>input]:min-h-0 [&>input]:opacity-0 ' +
      '[&>strong]:font-display [&>strong]:text-lg [&>strong]:font-semibold [&>strong]:tabular-nums ' +
      '[&>span]:text-sm [&>span]:leading-[1.4] [&>span]:text-muted',
  },
})
export class ChoiceCard {}
