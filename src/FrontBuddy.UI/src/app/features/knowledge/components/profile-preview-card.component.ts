import { Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { formatPhone, isValidLink } from '../validation/profile';

/**
 * "How the patient sees it" card from KnowledgeProfile.dc.html: a sample Telegram exchange built only from
 * the values on screen and fixed translated text. It never calls the bot or any AI (FR-025).
 */
@Component({
  selector: 'app-profile-preview-card',
  imports: [TranslocoPipe],
  template: `
    <section class="card flex flex-col gap-3 p-[18px]" aria-labelledby="preview-title">
      <h2 id="preview-title" class="fb-eyebrow">
        {{ 'knowledge.profile.preview.title' | transloco }}
      </h2>
      <div class="chat flex flex-col gap-2 p-3.5">
        <p class="bubble patient m-0">{{ 'knowledge.profile.preview.question' | transloco }}</p>
        <p class="bubble bot m-0" data-testid="preview-answer">
          <b class="ai-mark">{{ 'knowledge.profile.preview.aiMark' | transloco }}</b>
          @if (hasContent()) {
            @if (city() && address()) {
              {{
                'knowledge.profile.preview.address'
                  | transloco: { city: city(), address: address() }
              }}
            }
            @if (showMapLink()) {
              <a class="map-link" [href]="mapLink()" target="_blank" rel="noopener noreferrer">{{
                'knowledge.profile.preview.openOnMap' | transloco
              }}</a
              >.
            }
            @if (phone()) {
              {{ 'knowledge.profile.preview.phone' | transloco: { phone: formattedPhone() } }}
            }
          } @else {
            {{ 'knowledge.profile.preview.empty' | transloco }}
          }
        </p>
      </div>
      <p class="fb-muted m-0 text-xs">{{ 'knowledge.profile.preview.note' | transloco }}</p>
    </section>
  `,
  styles: `
    .card {
      background: var(--fb-surface);
      border: 1px solid var(--fb-border);
      border-radius: 14px;
      box-shadow: var(--fb-shadow-sm);
    }

    .chat {
      border-radius: 14px;
      background: var(--fb-surface-3);
    }

    .bubble {
      padding: 8px 11px;
      border-radius: 14px;
      font-size: 13px;
      line-height: 1.45;
      overflow-wrap: anywhere;
    }

    .patient {
      align-self: flex-end;
      max-width: 85%;
      background: var(--fb-tint-2);
      border-bottom-right-radius: 4px;
    }

    .bot {
      align-self: flex-start;
      max-width: 92%;
      background: var(--fb-surface);
      border-bottom-left-radius: 4px;
    }

    .ai-mark {
      margin-right: 4px;
      font-size: 10px;
      color: var(--fb-primary-strong);
    }

    .map-link {
      color: var(--fb-blue-fg);
      text-decoration: underline;
    }
  `,
})
export class ProfilePreviewCardComponent {
  readonly city = input('');
  readonly address = input('');
  readonly mapLink = input('');
  readonly phone = input('');

  protected readonly showMapLink = computed(() => isValidLink(this.mapLink()));
  protected readonly formattedPhone = computed(() => formatPhone(this.phone()));
  protected readonly hasContent = computed(
    () => !!(this.city().trim() && this.address().trim()) || !!this.phone().trim(),
  );
}
