import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  const navText = () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('nav')?.textContent ?? '';
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([]), provideHttpClient()] }).compileComponents();
  });

  it('shows only public links when signed out', () => {
    expect(navText().trim()).toBe('Services');
  });

  it('shows the schedule but not admin links to staff', () => {
    localStorage.setItem('bookwell.session', JSON.stringify({ token: 't', user: { _id: '1', name: 'S', email: 's@x.dev', role: 'staff' } }));
    const text = navText();
    expect(text).toContain('Schedule');
    expect(text).not.toContain('Admin');
    expect(text).not.toContain('My bookings');
  });
});
