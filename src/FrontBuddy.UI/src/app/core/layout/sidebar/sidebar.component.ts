import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideArrowRight,
  LucideBookOpen,
  LucideChevronsUpDown,
  LucideDynamicIcon,
  LucideGlobe,
  LucideIcon,
  LucideInbox,
  LucideMessageCircle,
  LucideSend,
  LucideUsers,
} from '@lucide/angular';
import { Badge } from 'primeng/badge';
import { Skeleton } from 'primeng/skeleton';
import { SessionService } from '@core/session/session.service';
import { ShellStateService } from '@core/shell/shell-state.service';

interface NavItem {
  path: string;
  labelKey: string;
  icon: LucideIcon;
  testId: string;
}

const SETUP_NAV: readonly NavItem[] = [
  {
    path: '/knowledge',
    labelKey: 'shell.nav.knowledge',
    icon: LucideBookOpen,
    testId: 'nav-knowledge',
  },
  {
    path: '/settings/telegram',
    labelKey: 'shell.nav.telegram',
    icon: LucideSend,
    testId: 'nav-telegram',
  },
  {
    path: '/settings/languages',
    labelKey: 'shell.nav.languages',
    icon: LucideGlobe,
    testId: 'nav-languages',
  },
  { path: '/staff', labelKey: 'shell.nav.staff', icon: LucideUsers, testId: 'nav-staff' },
];

@Component({
  selector: 'app-sidebar',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
    Badge,
    Skeleton,
    LucideDynamicIcon,
    LucideInbox,
    LucideMessageCircle,
    LucideChevronsUpDown,
    LucideArrowRight,
  ],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css',
})
export class SidebarComponent {
  protected readonly state = inject(ShellStateService);
  protected readonly session = inject(SessionService);
  protected readonly setupNav = SETUP_NAV;

  /** "Switch clinic" only for users with two or more clinics (US2 scenario 5). */
  protected readonly canSwitch = computed(
    () => this.session.hasMultipleClinics() || this.state.previewActive(),
  );

  /** Setup areas are for Owner and Administrator (permission matrix, FR-014). */
  protected readonly showSetup = computed(() => {
    const role = this.state.role();
    return role === 'owner' || role === 'administrator';
  });
}
