import { TestBed } from '@angular/core/testing';
import { ShellStateService } from '@core/shell/shell-state.service';
import { applyShellPreview } from './shell-preview.dev';

describe('applyShellPreview (dev)', () => {
  let state: ShellStateService;

  beforeEach(() => {
    state = TestBed.inject(ShellStateService);
  });

  const apply = (query: string) => applyShellPreview(state, new URLSearchParams(query));

  it('does nothing without preview=design', () => {
    apply('?role=owner&mode=live&conn=connected');
    expect(state.clinic()).toBeNull();
    expect(state.user()).toBeNull();
    expect(state.botMode()).toBeNull();
    expect(state.connection()).toBeNull();
    expect(state.inboxCount()).toBe(0);
    expect(state.previewActive()).toBe(false);
  });

  it('applies the artboard sample data with design defaults', () => {
    apply('?preview=design');
    expect(state.clinic()?.name).toBe('Стоматологія Посмішка');
    expect(state.user()?.name).toBe('Ірина Мельник');
    expect(state.role()).toBe('receptionist');
    expect(state.botMode()).toBe('test');
    expect(state.connection()).toBe('connected');
    expect(state.inboxCount()).toBe(7);
    expect(state.conversationCount()).toBe(3);
    expect(state.hasUrgent()).toBe(true);
    expect(state.notificationCount()).toBe(4);
    expect(state.testAccountCount()).toBe(3);
    expect(state.previewActive()).toBe(true);
  });

  it('applies role, mode and conn overrides', () => {
    apply('?preview=design&role=owner&mode=live&conn=reconnecting');
    expect(state.role()).toBe('owner');
    expect(state.user()?.name).toBe('Наталія Гнатюк');
    expect(state.botMode()).toBe('live');
    expect(state.connection()).toBe('reconnecting');
  });

  it('maps role=platform to the platform-admin flag with no clinic role', () => {
    apply('?preview=design&role=platform');
    expect(state.role()).toBeNull();
    expect(state.user()?.isPlatformAdmin).toBe(true);
    expect(state.roleKey()).toBe('roles.platform');
  });

  it('ignores invalid override values', () => {
    apply('?preview=design&role=hacker&mode=maybe&conn=wifi');
    expect(state.role()).toBe('receptionist');
    expect(state.botMode()).toBe('test');
    expect(state.connection()).toBe('connected');
  });

  it('applies the dark theme with theme=dark, also without the design preview', () => {
    const doc = document.implementation.createHTMLDocument();
    applyShellPreview(state, new URLSearchParams('?theme=dark'), doc);
    expect(doc.documentElement.classList.contains('fb-dark')).toBe(true);
    expect(state.previewActive()).toBe(false);
  });
});
