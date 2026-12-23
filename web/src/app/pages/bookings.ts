import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { apiError } from '../core/auth.interceptor';
import { AuthService } from '../core/auth.service';
import { Booking, BookingStatus } from '../core/models';

/** Customers see "My bookings"; staff and admins see the schedule with actions. */
@Component({
  selector: 'app-bookings',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <div class="toolbar">
      <h1>{{ auth.is('customer') ? 'My bookings' : 'Schedule' }}</h1>
      <label class="inline"><input type="checkbox" [checked]="upcoming()" (change)="toggleUpcoming()" /> Upcoming only</label>
      @if (auth.is('customer')) {
        <a class="btn" routerLink="/">New booking</a>
      }
    </div>
    @if (error()) {
      <p class="error">{{ error() }}</p>
    }
    <div class="list">
      @for (b of bookings(); track b._id) {
        <article class="card booking">
          <div class="when">
            <strong>{{ b.start | date: 'EEE d MMM' }}</strong>
            <span>{{ b.start | date: 'h:mm a' }} – {{ b.end | date: 'h:mm a' }}</span>
          </div>
          <div class="what">
            <strong>{{ b.service.name }}</strong>
            <span class="muted">
              @if (auth.is('customer')) {
                with {{ b.staff.name }}
              } @else {
                {{ b.customer.name }} · {{ b.customer.phone || b.customer.email }}
                @if (auth.is('admin')) {
                  · {{ b.staff.name }}
                }
              }
            </span>
            @if (b.notes) {
              <span class="muted notes">“{{ b.notes }}”</span>
            }
          </div>
          <div class="side">
            <span class="badge status-{{ b.status }}">{{ b.status }}</span>
            <span>{{ b.price | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
            <div class="actions">
              @for (action of actionsFor(b); track action.status) {
                <button class="btn" [class.ghost]="action.status === 'cancelled'" (click)="setStatus(b, action.status)">
                  {{ action.label }}
                </button>
              }
            </div>
          </div>
        </article>
      } @empty {
        <p class="muted">No bookings yet.</p>
      }
    </div>
  `,
  styles: `
    .inline { display: flex; gap: 6px; align-items: center; font-weight: 400; margin: 0; }
    .list { display: flex; flex-direction: column; gap: 10px; }
    .booking { display: grid; grid-template-columns: 150px 1fr auto; gap: 16px; align-items: center; }
    .when, .what { display: flex; flex-direction: column; gap: 2px; }
    .notes { font-size: 12px; }
    .side { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
    .actions { display: flex; gap: 6px; }
    @media (max-width: 640px) { .booking { grid-template-columns: 1fr; } .side { align-items: flex-start; } }
  `,
})
export class BookingsPage {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly upcoming = signal(true);
  protected readonly error = signal('');

  constructor() {
    this.load();
  }

  load() {
    this.api.bookings({ upcoming: this.upcoming() }).subscribe((b) => this.bookings.set(b));
  }

  toggleUpcoming() {
    this.upcoming.update((v) => !v);
    this.load();
  }

  actionsFor(b: Booking): { status: Exclude<BookingStatus, 'pending'>; label: string }[] {
    if (b.status === 'cancelled' || b.status === 'completed') return [];
    if (this.auth.is('customer')) return [{ status: 'cancelled', label: 'Cancel' }];
    return b.status === 'pending'
      ? [{ status: 'confirmed', label: 'Confirm' }, { status: 'cancelled', label: 'Decline' }]
      : [{ status: 'completed', label: 'Mark done' }, { status: 'cancelled', label: 'Cancel' }];
  }

  setStatus(b: Booking, status: Exclude<BookingStatus, 'pending'>) {
    this.error.set('');
    this.api.setStatus(b._id, status).subscribe({
      next: (updated) => this.bookings.update((list) => list.map((x) => (x._id === b._id ? updated : x))),
      error: (err: HttpErrorResponse) => this.error.set(apiError(err)),
    });
  }
}
