import { ShellStateService } from '@core/shell/shell-state.service';

/**
 * Production build: no preview. Development builds swap this file for `shell-preview.dev.ts`
 * (angular.json `fileReplacements`), so the sample data never ships.
 */
export function applyShellPreview(
  _state: ShellStateService,
  _params: URLSearchParams,
  _document?: Document,
): void {
  // Intentionally empty.
}
