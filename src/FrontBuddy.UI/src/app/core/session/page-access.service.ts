import { DestroyRef, inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';

/** The API denied the current page (403 not about clinic access): the shell shows "No access". */
@Service()
export class PageAccessService {
  private readonly current = signal(false);
  readonly denied = this.current.asReadonly();

  constructor() {
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationStart),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => this.current.set(false));
  }

  deny(): void {
    this.current.set(true);
  }
}
