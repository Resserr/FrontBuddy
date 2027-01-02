import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ConfirmationService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { getTranslocoTestingModule } from '@testing/transloco-testing';
import { KnowledgePageComponent } from '../pages/knowledge-page.component';
import { KnowledgeStateService } from '../services/knowledge-state.service';
import { HasUnsavedChanges, unsavedChangesGuard } from './unsaved-changes.guard';

let dirty = false;

@Component({ selector: 'app-dirty-tab', template: '<p>tab</p>' })
class DirtyTab implements HasUnsavedChanges {
  private readonly state = inject(KnowledgeStateService);
  hasUnsavedChanges = () => dirty;
  confirmLeave = () => this.state.confirmLeave();
}

@Component({ template: '<p>elsewhere</p>' })
class Elsewhere {}

describe('unsavedChangesGuard', () => {
  let confirmation: ConfirmationService;

  beforeEach(() => {
    dirty = false;
    TestBed.configureTestingModule({
      imports: [getTranslocoTestingModule()],
      providers: [
        providePrimeNG({ theme: 'none' }),
        provideRouter([
          {
            path: 'knowledge',
            component: KnowledgePageComponent,
            children: [
              { path: 'profile', component: DirtyTab, canDeactivate: [unsavedChangesGuard] },
              { path: 'hours', component: Elsewhere },
            ],
          },
          { path: 'clinics', component: Elsewhere },
        ]),
      ],
    });
  });

  async function openProfile() {
    const harness = await RouterTestingHarness.create('/knowledge/profile');
    const page = harness.fixture.debugElement.query(
      (d) => d.componentInstance instanceof KnowledgePageComponent,
    );
    confirmation = page.injector.get(ConfirmationService);
    return harness;
  }

  async function answer(accept: boolean) {
    const confirm = vi.spyOn(confirmation, 'confirm').mockImplementation((options) => {
      (accept ? options.accept : options.reject)?.();
      return confirmation;
    });
    return confirm;
  }

  it('leaves without asking when nothing changed', async () => {
    await openProfile();
    const confirm = await answer(true);

    await TestBed.inject(Router).navigateByUrl('/knowledge/hours');

    expect(confirm).not.toHaveBeenCalled();
    expect(TestBed.inject(Router).url).toBe('/knowledge/hours');
  });

  it('stays when the user chooses Stay', async () => {
    await openProfile();
    dirty = true;
    const confirm = await answer(false);

    await TestBed.inject(Router).navigateByUrl('/knowledge/hours');

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ header: 'Скасувати незбережені зміни?' }),
    );
    expect(TestBed.inject(Router).url).toBe('/knowledge/profile');
  });

  it('leaves when the user discards, also for "Switch clinic"', async () => {
    await openProfile();
    dirty = true;
    await answer(true);

    await TestBed.inject(Router).navigateByUrl('/clinics');

    expect(TestBed.inject(Router).url).toBe('/clinics');
  });
});
