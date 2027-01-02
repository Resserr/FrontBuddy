import { inject, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { ConfirmationService } from 'primeng/api';

/**
 * State shared by the Knowledge page header and its active tab. Provided by `KnowledgePageComponent`,
 * so it lives only while the Knowledge page is open.
 */
@Injectable()
export class KnowledgeStateService {
  private readonly confirmation = inject(ConfirmationService);
  private readonly transloco = inject(TranslocoService);

  /** Last successful save of the open tab's data (ISO UTC), or null if never saved. */
  readonly lastSavedUtc = signal<string | null>(null);

  /**
   * True while the "Discard unsaved changes?" dialog is open. The page renders the dialog only then:
   * PrimeNG keeps an unnamed `alertdialog` element in the page while it is closed (axe aria-dialog-name).
   */
  readonly leavePromptOpen = signal(false);

  /** Asks whether to discard unsaved edits; resolves true to leave (FR-018). */
  async confirmLeave(): Promise<boolean> {
    this.leavePromptOpen.set(true);
    // Let the page render the dialog before asking it to open.
    await new Promise((resolve) => setTimeout(resolve));
    const leave = await new Promise<boolean>((resolve) => {
      this.confirmation.confirm({
        key: 'knowledge-leave',
        header: this.transloco.translate('knowledge.save.leaveTitle'),
        message: this.transloco.translate('knowledge.save.leaveText'),
        acceptLabel: this.transloco.translate('knowledge.save.leave'),
        rejectLabel: this.transloco.translate('knowledge.save.stay'),
        acceptButtonProps: { severity: 'danger' },
        rejectButtonProps: { severity: 'secondary', outlined: true },
        defaultFocus: 'reject',
        accept: () => resolve(true),
        reject: () => resolve(false),
      });
    });
    this.leavePromptOpen.set(false);
    return leave;
  }
}
