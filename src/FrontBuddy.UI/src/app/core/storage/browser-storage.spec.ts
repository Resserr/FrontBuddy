import { TestBed } from '@angular/core/testing';
import { BrowserStorage } from './browser-storage';

describe('BrowserStorage', () => {
  let storage: BrowserStorage;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    storage = TestBed.inject(BrowserStorage);
  });

  it('reads and writes localStorage', () => {
    storage.local.set('k', 'v');
    expect(localStorage.getItem('k')).toBe('v');
    expect(storage.local.get('k')).toBe('v');
    storage.local.remove('k');
    expect(storage.local.get('k')).toBeNull();
  });

  it('keeps sessionStorage separate from localStorage', () => {
    storage.session.set('k', 'tab');
    expect(sessionStorage.getItem('k')).toBe('tab');
    expect(storage.local.get('k')).toBeNull();
  });

  it('falls back to memory when storage throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    storage.local.set('k', 'v');
    expect(storage.local.get('k')).toBe('v');
    spy.mockRestore();
    getSpy.mockRestore();
  });
});
