import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { translateSignal, TranslocoPipe } from '@jsverse/transloco';
import { LucideBell, LucideChevronDown, LucideSearch } from '@lucide/angular';
import { MenuItem } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputText } from 'primeng/inputtext';
import { Menu } from 'primeng/menu';
import { Skeleton } from 'primeng/skeleton';
import { OverlayBadge } from 'primeng/overlaybadge';
import { SelectButton } from 'primeng/selectbutton';
import { Tag } from 'primeng/tag';
import { UiLanguageService } from '@core/i18n/ui-language.service';
import { UiLanguage } from '@core/i18n/ui-languages';
import { SessionService } from '@core/session/session.service';
import { ShellStateService } from '@core/shell/shell-state.service';

@Component({
  selector: 'app-topbar',
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    ButtonDirective,
    IconField,
    InputIcon,
    InputText,
    Menu,
    OverlayBadge,
    SelectButton,
    Skeleton,
    Tag,
    LucideBell,
    LucideChevronDown,
    LucideSearch,
  ],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.css',
})
export class TopbarComponent {
  protected readonly state = inject(ShellStateService);
  protected readonly language = inject(UiLanguageService);
  protected readonly session = inject(SessionService);

  /** Language codes, not copy: shown as-is in both UI languages. */
  protected readonly languageOptions: { label: string; value: UiLanguage }[] = [
    { label: 'UK', value: 'uk' },
    { label: 'EN', value: 'en' },
  ];

  private readonly signOutLabel = translateSignal('shell.topbar.signOut');

  protected readonly accountMenu = computed<MenuItem[]>(() => [
    { label: this.signOutLabel(), command: () => void this.session.signOut() },
  ]);

  protected setLanguage(lang: UiLanguage | null): void {
    if (lang) {
      this.language.setLang(lang);
    }
  }
}
