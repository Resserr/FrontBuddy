import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Toast } from 'primeng/toast';
import { SidebarComponent } from '@core/layout/sidebar/sidebar.component';
import { TopbarComponent } from '@core/layout/topbar/topbar.component';
import { PageAccessService } from '@core/session/page-access.service';
import { ShellStateService } from '@core/shell/shell-state.service';
import { NoAccessStateComponent } from '@shared/components/no-access-state.component';

/** App shell from Inbox.dc.html: sidebar + (top bar over routed content). Desktop layout only for now. */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    TranslocoPipe,
    Toast,
    SidebarComponent,
    TopbarComponent,
    NoAccessStateComponent,
  ],
  template: `
    <a class="shell-skip" href="#main">{{ 'shell.skipToContent' | transloco }}</a>
    <div class="flex min-h-dvh items-stretch">
      <app-sidebar class="shell-sidebar" />
      <div class="flex min-w-0 flex-1 flex-col">
        <app-topbar class="sticky top-0 z-10" />
        <main
          id="main"
          tabindex="-1"
          class="flex min-w-0 flex-1 flex-col gap-[18px] px-7 pt-6 pb-7"
        >
          @if (pageAccess.denied()) {
            <app-no-access-state [roleKey]="shell.roleKey()" />
          } @else {
            <router-outlet />
          }
        </main>
      </div>
    </div>
    <p-toast position="bottom-right" />
  `,
  styles: `
    .shell-sidebar {
      flex: 0 0 248px;
      background: var(--fb-surface);
      border-right: 1px solid var(--fb-border);
    }

    main:focus {
      outline: none;
    }

    .shell-skip {
      position: absolute;
      left: 12px;
      top: -48px;
      z-index: 20;
      padding: 8px 12px;
      border-radius: 10px;
      background: var(--fb-surface);
      color: var(--fb-primary-strong);
      box-shadow: var(--fb-shadow);
      font-weight: 600;
    }

    .shell-skip:focus {
      top: 12px;
      outline: 2px solid var(--fb-primary-strong);
      outline-offset: 2px;
    }
  `,
})
export class ShellComponent {
  protected readonly pageAccess = inject(PageAccessService);
  protected readonly shell = inject(ShellStateService);
}
