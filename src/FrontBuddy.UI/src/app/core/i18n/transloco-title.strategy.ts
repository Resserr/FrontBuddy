import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { combineLatest, of, Subject, switchMap } from 'rxjs';

/** Route `title` values are translation keys; renders "<page> · FrontBuddy" and follows language changes. */
@Injectable({ providedIn: 'root' })
export class TranslocoTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly transloco = inject(TranslocoService);
  private readonly titleKey = new Subject<string | undefined>();

  constructor() {
    super();
    this.titleKey
      .pipe(
        switchMap((key) =>
          combineLatest([
            key ? this.transloco.selectTranslate<string>(key) : of(undefined),
            this.transloco.selectTranslate<string>('app.name'),
          ]),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(([page, app]) => this.title.setTitle(page ? `${page} · ${app}` : app));
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.titleKey.next(this.buildTitle(snapshot));
  }
}
