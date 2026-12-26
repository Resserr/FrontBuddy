import { TestBed } from '@angular/core/testing';
import { ClinicSelectionStore } from './clinic-selection.store';

describe('ClinicSelectionStore', () => {
  let store: ClinicSelectionStore;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    store = TestBed.inject(ClinicSelectionStore);
  });

  it('keeps the tab clinic in sessionStorage only', () => {
    store.setTabClinic('c1');
    expect(sessionStorage.getItem('fb.clinic.selected')).toBe('c1');
    expect(store.tabClinicId()).toBe('c1');
    expect(localStorage.length).toBe(0);
    store.clearTab();
    expect(store.tabClinicId()).toBeNull();
  });

  it('returns the last used clinic only for the same user', () => {
    store.setLastUsed('u1', 'c1');
    expect(JSON.parse(localStorage.getItem('fb.clinic.lastUsed') ?? '')).toEqual({
      userId: 'u1',
      tenantId: 'c1',
    });
    expect(store.lastUsedFor('u1')).toBe('c1');
    expect(store.lastUsedFor('u2')).toBeNull();
  });

  it.each(['not json', '{"userId":1}', '"c1"'])('removes an invalid value %s', (raw) => {
    localStorage.setItem('fb.clinic.lastUsed', raw);
    expect(store.lastUsedFor('u1')).toBeNull();
    expect(localStorage.getItem('fb.clinic.lastUsed')).toBeNull();
  });

  it('keeps last used independent of the tab selection', () => {
    store.setLastUsed('u1', 'c1');
    store.setTabClinic('c2');
    store.clearTab();
    expect(store.lastUsedFor('u1')).toBe('c1');
  });
});
