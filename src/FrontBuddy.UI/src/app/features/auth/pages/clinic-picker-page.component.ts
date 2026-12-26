import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideInfo } from '@lucide/angular';
import { Skeleton } from 'primeng/skeleton';
import { firstName } from '@core/session/initials';
import { SessionService } from '@core/session/session.service';
import { FocusOnInitDirective } from '@shared/directives/focus-on-init.directive';
import { AccountHeaderComponent } from '../components/account-header.component';
import { ClinicCardComponent } from '../components/clinic-card.component';

/** Greeting by local time; the name is used as given (no vocative, research R10). */
function greetingKey(hour: number): string {
  if (hour < 12) {
    return 'clinics.greeting.morning';
  }
  return hour < 18 ? 'clinics.greeting.day' : 'clinics.greeting.evening';
}

/** Clinic picker: docs/design/source/ClinicPicker.dc.html. */
@Component({
  selector: 'app-clinic-picker-page',
  imports: [
    TranslocoPipe,
    LucideInfo,
    Skeleton,
    FocusOnInitDirective,
    AccountHeaderComponent,
    ClinicCardComponent,
  ],
  template: `
    <div class="flex min-h-dvh flex-col">
      <app-account-header />
      <main class="mx-auto flex w-full max-w-[1080px] flex-1 flex-col gap-8 px-8 pt-14 pb-16">
        <div class="flex flex-col gap-2">
          <h1 class="cpk-heading" appFocusOnInit>
            {{ greeting | transloco: { name: name() } }}
          </h1>
          <p class="fb-muted m-0 text-[15px]">
            {{ 'clinics.subtitle' | transloco: { count: session.memberships().length } }}
          </p>
        </div>

        @if (session.status() === 'loading') {
          <div class="cpk-grid" aria-busy="true" [attr.aria-label]="'clinics.loading' | transloco">
            @for (i of [1, 2]; track i) {
              <p-skeleton height="190px" borderRadius="16px" />
            }
          </div>
        } @else {
          <ul
            class="cpk-grid m-0 list-none p-0"
            [attr.aria-label]="'clinics.listLabel' | transloco"
          >
            @for (clinic of session.memberships(); track clinic.tenantId; let i = $index) {
              <li>
                <app-clinic-card
                  [membership]="clinic"
                  [index]="i"
                  [lastUsed]="clinic.tenantId === lastUsedId()"
                  (open)="open(clinic.tenantId)"
                />
              </li>
            }
          </ul>
        }

        <p class="fb-muted m-0 flex items-center gap-2 text-[13px]">
          <svg lucideInfo [size]="14" aria-hidden="true"></svg>{{ 'clinics.notListed' | transloco }}
        </p>
      </main>
    </div>
  `,
  styles: `
    .cpk-heading {
      font-size: 32px;
      line-height: 1.2;
      letter-spacing: -0.03em;
    }

    .cpk-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 16px;
    }
  `,
})
export class ClinicPickerPageComponent {
  protected readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly greeting = greetingKey(new Date().getHours());
  protected readonly name = computed(() => firstName(this.session.user()?.displayName ?? ''));
  protected readonly lastUsedId = computed(() => {
    this.session.user();
    return this.session.lastUsedClinicId();
  });

  protected async open(tenantId: string): Promise<void> {
    this.session.selectClinic(tenantId);
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    await this.router.navigateByUrl(this.session.homeFor(returnUrl));
  }
}
