import { Component, computed, input } from '@angular/core';
import { IntervalForm } from '../models/opening-hours.model';
import { timelineSegments } from '../validation/hours';

/**
 * The 06–24 bar from KnowledgeHours.dc.html. Decorative: the times are already readable in the row.
 */
@Component({
  selector: 'app-day-timeline',
  template: `
    <span class="bar" aria-hidden="true">
      @for (segment of segments(); track $index) {
        <span class="segment" [style.left.%]="segment.left" [style.right.%]="segment.right"></span>
      }
    </span>
  `,
  styles: `
    :host {
      display: block;
    }

    .bar {
      position: relative;
      display: block;
      height: 10px;
      border-radius: 99px;
      background: var(--fb-surface-2);
    }

    .segment {
      position: absolute;
      top: 0;
      bottom: 0;
      border-radius: 99px;
      background: var(--fb-primary);
      opacity: 0.85;
    }
  `,
})
export class DayTimelineComponent {
  readonly intervals = input<readonly IntervalForm[]>([]);
  readonly open = input(true);

  protected readonly segments = computed(() =>
    this.open() ? timelineSegments(this.intervals()) : [],
  );
}
