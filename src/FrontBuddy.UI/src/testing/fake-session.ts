import { signal } from '@angular/core';
import { vi } from 'vitest';
import { SessionStatus } from '@core/session/session.service';

/** Minimal SessionService stand-in for shell component specs. */
export function fakeSession() {
  return {
    status: signal<SessionStatus>('ready'),
    hasMultipleClinics: signal(false),
    signOut: vi.fn().mockResolvedValue(undefined),
  };
}
