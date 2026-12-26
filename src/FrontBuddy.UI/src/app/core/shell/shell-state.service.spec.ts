import { TestBed } from '@angular/core/testing';
import { ShellStateService } from './shell-state.service';

describe('ShellStateService', () => {
  let state: ShellStateService;

  beforeEach(() => {
    state = TestBed.inject(ShellStateService);
  });

  it('starts neutral', () => {
    expect(state.clinic()).toBeNull();
    expect(state.user()).toBeNull();
    expect(state.role()).toBeNull();
    expect(state.botMode()).toBeNull();
    expect(state.connection()).toBeNull();
    expect(state.inboxCount()).toBe(0);
    expect(state.conversationCount()).toBe(0);
    expect(state.hasUrgent()).toBe(false);
    expect(state.notificationCount()).toBe(0);
    expect(state.roleKey()).toBeNull();
  });

  it('derives the role key, preferring the platform-admin flag', () => {
    state.role.set('viewer');
    expect(state.roleKey()).toBe('roles.viewer');

    state.user.set({ name: 'x', initials: 'x', isPlatformAdmin: true });
    expect(state.roleKey()).toBe('roles.platform');
  });

  it('resets clinic-scoped values', () => {
    state.botMode.set('live');
    state.connection.set('connected');
    state.inboxCount.set(3);
    state.hasUrgent.set(true);
    state.resetClinicScoped();
    expect(state.botMode()).toBeNull();
    expect(state.connection()).toBeNull();
    expect(state.inboxCount()).toBe(0);
    expect(state.hasUrgent()).toBe(false);
  });
});
