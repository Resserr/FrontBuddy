import { Component, inject } from '@angular/core';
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
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
    Badge,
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
  protected readonly setupNav = SETUP_NAV;
}
