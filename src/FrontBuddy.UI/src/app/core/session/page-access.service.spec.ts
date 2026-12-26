import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { PageAccessService } from './page-access.service';

@Component({ template: '' })
class EmptyPage {}

describe('PageAccessService', () => {
  it('is cleared by the next navigation', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: EmptyPage }])],
    });
    const access = TestBed.inject(PageAccessService);
    access.deny();
    expect(access.denied()).toBe(true);
    await TestBed.inject(Router).navigateByUrl('/other');
    expect(access.denied()).toBe(false);
  });
});
