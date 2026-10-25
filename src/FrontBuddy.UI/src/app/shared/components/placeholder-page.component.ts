import { Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/** Empty page used by feature routes until their screens are built. */
@Component({
  selector: 'app-placeholder-page',
  imports: [TranslocoPipe],
  template: `
    <div class="flex flex-col gap-1">
      <h1>{{ titleKey() | transloco }}</h1>
      <p class="fb-muted m-0">{{ 'app.comingSoon' | transloco }}</p>
    </div>
  `,
})
export class PlaceholderPageComponent {
  readonly titleKey = input.required<string>();
}
