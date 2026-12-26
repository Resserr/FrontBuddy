import { afterNextRender, Directive, ElementRef, inject } from '@angular/core';

/**
 * Moves focus to the host (usually the page `h1`) when it is first rendered, so screen-reader
 * and keyboard users start at the new page or state (FR-029).
 */
@Directive({
  selector: '[appFocusOnInit]',
  host: { tabindex: '-1', class: 'outline-none' },
})
export class FocusOnInitDirective {
  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => element.nativeElement.focus({ preventScroll: true }));
  }
}
