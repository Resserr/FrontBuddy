import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  DOCUMENT,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, TitleStrategy } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { provideLucideConfig } from '@lucide/angular';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { provideAuth } from '@core/auth/auth-build';
import { apiErrorInterceptor } from '@core/http/api-error.interceptor';
import { authInterceptor } from '@core/http/auth.interceptor';
import { clinicInterceptor } from '@core/http/clinic.interceptor';
import { TranslocoHttpLoader } from '@core/i18n/transloco-loader';
import { TranslocoTitleStrategy } from '@core/i18n/transloco-title.strategy';
import { UiLanguageService } from '@core/i18n/ui-language.service';
import { DEFAULT_UI_LANGUAGE, UI_LANGUAGES } from '@core/i18n/ui-languages';
import { applyShellPreview } from '@core/shell/preview/shell-preview';
import { ShellStateService } from '@core/shell/shell-state.service';
import { FrontBuddyPreset } from '@core/theme/frontbuddy-preset';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: TitleStrategy, useClass: TranslocoTitleStrategy },
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor, clinicInterceptor, apiErrorInterceptor]),
    ),
    ...provideAuth(),
    MessageService,
    provideTransloco({
      config: {
        availableLangs: [...UI_LANGUAGES],
        defaultLang: DEFAULT_UI_LANGUAGE,
        fallbackLang: 'en',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
    providePrimeNG({
      license:
        'eyJpZCI6ImYwMmI1MWE4LTEwZGEtNDRhNC05NTQxLTY3NjU4NTZhZGIxZiIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3OTI4ODQwMTAsImV4cCI6MTgyNDQyMDAxMH0.qP0Fbs9R_8-tl_T7Up446O3d7dxYn-vG4RxDrvc4RNFLGQXWzdLgn6CtEF_23AzzB_RwtQm_BNIKbx2rxiXRAA',
      theme: {
        preset: FrontBuddyPreset,
        options: {
          darkModeSelector: '.fb-dark',
          cssLayer: { name: 'primeng', order: 'theme, base, primeng' },
        },
      },
    }),
    provideLucideConfig({ size: 16, strokeWidth: 1.75 }),
    provideAppInitializer(() => {
      inject(UiLanguageService).restore();
      const document = inject(DOCUMENT);
      const search = document.defaultView?.location.search ?? '';
      applyShellPreview(inject(ShellStateService), new URLSearchParams(search), document);
    }),
  ],
};
