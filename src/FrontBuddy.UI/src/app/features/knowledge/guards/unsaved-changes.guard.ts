import { CanDeactivateFn } from '@angular/router';

/** A routed page that can hold unsaved edits (FR-018). */
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
  /** Asks the user; resolves true to discard the edits and leave. */
  confirmLeave(): Promise<boolean>;
}

/**
 * Asks before leaving a page with unsaved edits: another tab, another page, or "Switch clinic" (a router
 * link). Reloading or closing the browser tab is covered by each page's `beforeunload` handler.
 */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) =>
  component.hasUnsavedChanges() ? component.confirmLeave() : true;
