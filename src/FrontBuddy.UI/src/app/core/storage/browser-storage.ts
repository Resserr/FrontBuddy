import { DOCUMENT, inject, Service } from '@angular/core';

export interface StorageArea {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/**
 * Safe access to localStorage (shared by tabs) and sessionStorage (per tab).
 * Falls back to memory when the browser blocks storage. Only ids, tokens and the UI language
 * go here: never names, emails or patient data.
 */
@Service()
export class BrowserStorage {
  private readonly window = inject(DOCUMENT).defaultView;

  readonly local: StorageArea = this.area(() => this.window?.localStorage);
  readonly session: StorageArea = this.area(() => this.window?.sessionStorage);

  private area(resolve: () => Storage | undefined): StorageArea {
    const memory = new Map<string, string>();
    const storage = (): Storage | null => {
      try {
        return resolve() ?? null;
      } catch {
        return null;
      }
    };
    return {
      get: (key) => {
        try {
          const s = storage();
          return s ? s.getItem(key) : (memory.get(key) ?? null);
        } catch {
          return memory.get(key) ?? null;
        }
      },
      set: (key, value) => {
        try {
          const s = storage();
          if (s) {
            s.setItem(key, value);
            return;
          }
        } catch {
          // fall through to memory
        }
        memory.set(key, value);
      },
      remove: (key) => {
        memory.delete(key);
        try {
          storage()?.removeItem(key);
        } catch {
          // ignore
        }
      },
    };
  }
}
