import { inject, Service } from '@angular/core';
import { BrowserStorage } from '@core/storage/browser-storage';

const TAB_KEY = 'fb.clinic.selected';
const LAST_USED_KEY = 'fb.clinic.lastUsed';

interface LastUsed {
  userId: string;
  tenantId: string;
}

function isLastUsed(value: unknown): value is LastUsed {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as LastUsed).userId === 'string' &&
    typeof (value as LastUsed).tenantId === 'string'
  );
}

/**
 * Selected clinic per browser tab (sessionStorage) and the last used clinic per browser,
 * tied to the internal user id so it is never applied to another person.
 */
@Service()
export class ClinicSelectionStore {
  private readonly storage = inject(BrowserStorage);

  tabClinicId(): string | null {
    return this.storage.session.get(TAB_KEY);
  }

  setTabClinic(tenantId: string): void {
    this.storage.session.set(TAB_KEY, tenantId);
  }

  clearTab(): void {
    this.storage.session.remove(TAB_KEY);
  }

  lastUsedFor(userId: string): string | null {
    const raw = this.storage.local.get(LAST_USED_KEY);
    if (raw === null) {
      return null;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    if (!isLastUsed(parsed)) {
      this.storage.local.remove(LAST_USED_KEY);
      return null;
    }
    return parsed.userId === userId ? parsed.tenantId : null;
  }

  setLastUsed(userId: string, tenantId: string): void {
    const value: LastUsed = { userId, tenantId };
    this.storage.local.set(LAST_USED_KEY, JSON.stringify(value));
  }
}
