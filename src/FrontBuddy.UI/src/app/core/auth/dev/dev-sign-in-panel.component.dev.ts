import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { provideTranslocoScope, TranslocoPipe } from '@jsverse/transloco';
import { LucideTerminal } from '@lucide/angular';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { Textarea } from 'primeng/textarea';
import { AuthProvider } from '@core/auth/auth-provider';
import { SessionService } from '@core/session/session.service';

/*
 * DEV ONLY: rendered on the sign-in page through DEV_SIGN_IN_PANEL from auth-build.dev.ts.
 * Production builds never import this file or its `dev` translation scope (SC-004).
 */

type PanelError = 'malformed' | 'rejected';

@Component({
  selector: 'app-dev-sign-in-panel',
  imports: [TranslocoPipe, ButtonDirective, Message, Textarea, LucideTerminal],
  providers: [provideTranslocoScope('dev')],
  template: `
    <section class="dev-panel flex flex-col gap-3 p-4" aria-labelledby="dev-sign-in-title">
      <h2 id="dev-sign-in-title" class="dev-title flex items-center gap-2">
        <svg lucideTerminal [size]="14"></svg>{{ 'dev.signIn.title' | transloco }}
      </h2>
      <p class="fb-muted m-0 text-[12.5px]">{{ 'dev.signIn.hint' | transloco }}</p>
      <code class="dev-command fb-mono">{{ 'dev.signIn.command' | transloco }}</code>
      <form class="flex flex-col gap-2" (submit)="submit($event)">
        <label for="dev-token" class="text-[13px] font-medium">
          {{ 'dev.signIn.tokenLabel' | transloco }}
        </label>
        <textarea
          pTextarea
          id="dev-token"
          rows="3"
          spellcheck="false"
          autocomplete="off"
          class="fb-mono w-full text-[12px]"
          [value]="token()"
          (input)="token.set($any($event.target).value)"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-describedby]="error() ? 'dev-token-error' : null"
          data-testid="dev-token"
        ></textarea>
        @if (error(); as error) {
          <p-message severity="error" size="small" variant="simple">
            <span id="dev-token-error" role="alert" data-testid="dev-token-error">
              {{ 'dev.signIn.errors.' + error | transloco }}
            </span>
          </p-message>
        }
        <button
          pButton
          type="submit"
          severity="secondary"
          size="small"
          [disabled]="busy()"
          data-testid="dev-sign-in"
        >
          {{ (busy() ? 'dev.signIn.submitting' : 'dev.signIn.submit') | transloco }}
        </button>
      </form>
    </section>
  `,
  styles: `
    .dev-panel {
      border: 1px dashed var(--fb-amber);
      border-radius: 12px;
      background: var(--fb-amber-bg);
    }

    .dev-title {
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--fb-amber-fg);
    }

    .dev-command {
      display: block;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--fb-surface);
      font-size: 11.5px;
      line-height: 1.5;
      overflow-wrap: anywhere;
    }
  `,
})
export class DevSignInPanelComponent {
  private readonly auth = inject(AuthProvider);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly token = signal('');
  protected readonly error = signal<PanelError | null>(null);
  protected readonly busy = signal(false);

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.error.set(null);
    this.busy.set(true);
    try {
      const result = await this.auth.signIn({ kind: 'dev-token', token: this.token() });
      if (!result.ok) {
        this.error.set('malformed');
        return;
      }
      const status = await this.session.load();
      if (status === 'signed-out') {
        this.error.set('rejected');
        return;
      }
      this.token.set('');
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(this.session.homeFor(returnUrl));
    } finally {
      this.busy.set(false);
    }
  }
}
