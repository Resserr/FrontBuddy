import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthProvider } from '@core/auth/auth-provider';
import { SessionService } from '@core/session/session.service';
import { FakeAuthProvider } from '@testing/fake-auth-provider';
import { signedInGuard } from './signed-in.guard';
import { signedOutGuard } from './signed-out.guard';

@Component({ template: '' })
class EmptyPage {}

describe('signedInGuard and signedOutGuard', () => {
  function setup(token: string | null, sessionEnded = false) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'sign-in', component: EmptyPage, canActivate: [signedOutGuard] },
          { path: 'work', component: EmptyPage, canActivate: [signedInGuard] },
          { path: '**', component: EmptyPage },
        ]),
        { provide: AuthProvider, useValue: new FakeAuthProvider(token) },
        { provide: SessionService, useValue: { sessionEnded: () => sessionEnded } },
      ],
    });
  }
  const url = () => TestBed.inject(Router).url;

  it('lets a signed-in user through', async () => {
    setup('t');
    await RouterTestingHarness.create('/work');
    expect(url()).toBe('/work');
  });

  it('sends a signed-out user to sign-in with the return URL', async () => {
    setup(null);
    await RouterTestingHarness.create('/work?tab=2');
    expect(url()).toBe('/sign-in?returnUrl=%2Fwork%3Ftab%3D2');
  });

  it('adds the session-ended reason when the API ended the sign-in', async () => {
    setup(null, true);
    await RouterTestingHarness.create('/work');
    expect(url()).toBe('/sign-in?returnUrl=%2Fwork&reason=expired');
  });

  it('sends a signed-in user from sign-in to a safe return URL only', async () => {
    setup('t');
    await RouterTestingHarness.create('/sign-in?returnUrl=%2Fwork');
    expect(url()).toBe('/work');
    await TestBed.inject(Router).navigateByUrl('/sign-in?returnUrl=https%3A%2F%2Fevil.example');
    expect(url()).toBe('/');
  });
});
