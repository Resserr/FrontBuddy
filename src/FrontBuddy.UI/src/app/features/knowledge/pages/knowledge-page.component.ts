import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCheck } from '@lucide/angular';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { UiLanguageService } from '@core/i18n/ui-language.service';
import { NowService } from '@core/time/now.service';
import { TimeAgoPipe } from '@shared/pipes/time-ago.pipe';
import { KnowledgeStateService } from '../services/knowledge-state.service';

/**
 * Header and tab bar of KnowledgeProfile.dc.html / KnowledgeHours.dc.html. Only the Profile and Hours
 * tabs, without counts, and no completeness card (FR-020). The tabs are links (`nav` + `aria-current`),
 * as in the artboard, because each one is its own route.
 */
@Component({
  selector: 'app-knowledge-page',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
    TimeAgoPipe,
    LucideCheck,
    ConfirmDialog,
  ],
  providers: [KnowledgeStateService, ConfirmationService],
  template: `
    <div class="flex w-full max-w-[1240px] flex-col gap-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="flex flex-col gap-1">
          <h1>{{ 'pages.knowledge.title' | transloco }}</h1>
          <p class="fb-muted m-0">{{ 'knowledge.subtitle' | transloco }}</p>
        </div>
        @if (state.lastSavedUtc(); as saved) {
          <span
            class="fb-muted flex items-center gap-1.5 text-[13px]"
            data-testid="saved-indicator"
          >
            <svg lucideCheck [size]="14" class="saved-icon" aria-hidden="true"></svg>
            {{ 'knowledge.saved' | transloco: { ago: (saved | timeAgo: now.now() : lang()) } }}
          </span>
        }
      </div>
      <nav class="ktabs" [attr.aria-label]="'knowledge.tabsLabel' | transloco">
        <a
          class="ktab"
          routerLink="profile"
          routerLinkActive="on"
          ariaCurrentWhenActive="page"
          data-testid="tab-profile"
          >{{ 'knowledge.tabs.profile' | transloco }}</a
        >
        <a
          class="ktab"
          routerLink="hours"
          routerLinkActive="on"
          ariaCurrentWhenActive="page"
          data-testid="tab-hours"
          >{{ 'knowledge.tabs.hours' | transloco }}</a
        >
      </nav>
      <router-outlet />
    </div>
    @if (state.leavePromptOpen()) {
      <p-confirmdialog key="knowledge-leave" [style]="{ width: '420px' }" />
    }
  `,
  styles: `
    .saved-icon {
      color: var(--fb-green);
    }

    .ktabs {
      display: flex;
      gap: 2px;
      border-bottom: 1px solid var(--fb-border);
      overflow-x: auto;
    }

    .ktab {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 10px 12px;
      margin-bottom: -1px;
      border-bottom: 2px solid transparent;
      font-size: 14px;
      font-weight: 500;
      color: var(--fb-text-2);
      text-decoration: none;
      white-space: nowrap;
    }

    .ktab.on {
      color: var(--fb-text);
      border-bottom-color: var(--fb-primary);
    }

    .ktab:focus-visible {
      outline: 2px solid var(--fb-primary-strong);
      outline-offset: -2px;
      border-radius: 8px;
    }
  `,
})
export class KnowledgePageComponent {
  protected readonly state = inject(KnowledgeStateService);
  protected readonly now = inject(NowService);
  protected readonly lang = inject(UiLanguageService).lang;
}
