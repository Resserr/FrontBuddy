import { NgComponentOutlet, NgOptimizedImage } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCalendar, LucideShield } from '@lucide/angular';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { SelectButton } from 'primeng/selectbutton';
import { map } from 'rxjs';
import { DEV_SIGN_IN_PANEL } from '@core/auth/auth-build';
import { AuthProvider } from '@core/auth/auth-provider';
import { UiLanguageService } from '@core/i18n/ui-language.service';
import { UiLanguage } from '@core/i18n/ui-languages';
import { FocusOnInitDirective } from '@shared/directives/focus-on-init.directive';

/** Sign-in page: docs/design/source/SignIn.dc.html, plus the dev-only panel in dev builds. */
@Component({
  selector: 'app-sign-in-page',
  imports: [
    NgComponentOutlet,
    NgOptimizedImage,
    FormsModule,
    TranslocoPipe,
    ButtonDirective,
    Message,
    SelectButton,
    LucideCalendar,
    LucideShield,
    FocusOnInitDirective,
  ],
  templateUrl: './sign-in-page.component.html',
  styleUrl: './sign-in-page.component.css',
})
export class SignInPageComponent {
  private readonly auth = inject(AuthProvider);
  protected readonly language = inject(UiLanguageService);

  /** Null in production builds: the developer-only area is not there at all. */
  protected readonly devPanel = DEV_SIGN_IN_PANEL;

  /** Language names are shown in their own language in both UIs. */
  protected readonly languageOptions: { label: string; value: UiLanguage }[] = [
    { label: 'Українська', value: 'uk' },
    { label: 'English', value: 'en' },
  ];

  protected readonly expired = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('reason') === 'expired')),
    { initialValue: false },
  );
  protected readonly notAvailable = signal(false);

  protected async signInWithMicrosoft(): Promise<void> {
    const result = await this.auth.signIn({ kind: 'redirect' });
    this.notAvailable.set(!result.ok && result.reason === 'not-available');
  }

  protected setLanguage(lang: UiLanguage | null): void {
    if (lang) {
      this.language.setLang(lang);
    }
  }
}
