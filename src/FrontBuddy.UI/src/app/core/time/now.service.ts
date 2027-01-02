import { DestroyRef, inject, Service, signal } from '@angular/core';

/** The current time as a signal, ticking every 30 s, for relative times such as "Saved · 2 min ago". */
@Service()
export class NowService {
  private readonly current = signal(Date.now());
  readonly now = this.current.asReadonly();

  constructor() {
    const timer = setInterval(() => this.current.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Refreshes immediately, e.g. right after a save. */
  tick(): void {
    this.current.set(Date.now());
  }
}
