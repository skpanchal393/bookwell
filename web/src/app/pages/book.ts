import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { apiError } from '../core/auth.interceptor';
import { Service, Slot, Staff } from '../core/models';

/** "YYYY-MM-DD" for today + n days in the user's local calendar. */
function day(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('en-CA');
}

@Component({
  selector: 'app-book',
  imports: [CurrencyPipe, DatePipe, FormsModule],
  template: `
    @if (service(); as s) {
      <h1>Book: {{ s.name }}</h1>
      <p class="muted">{{ s.durationMinutes }} minutes · {{ s.price | currency: 'INR' : 'symbol' : '1.0-0' }}</p>

      <div class="card step">
        <h2>1. Who would you like to see?</h2>
        <div class="choices">
          @for (st of staff(); track st._id) {
            <button class="choice" [class.on]="staffId() === st._id" (click)="staffId.set(st._id)">
              <strong>{{ st.name }}</strong><span class="muted">{{ st.title }}</span>
            </button>
          }
        </div>
      </div>

      @if (staffId()) {
        <div class="card step">
          <h2>2. Pick a day</h2>
          <div class="choices days">
            @for (d of days; track d) {
              <button class="choice" [class.on]="date() === d" (click)="date.set(d)">
                <span class="muted">{{ d | date: 'EEE' }}</span><strong>{{ d | date: 'd MMM' }}</strong>
              </button>
            }
          </div>
        </div>

        <div class="card step">
          <h2>3. Choose a time</h2>
          @if (loadingSlots()) {
            <p class="muted">Checking availability…</p>
          } @else {
            <div class="choices">
              @for (slot of slots(); track slot.start) {
                <button class="choice time" [class.on]="picked()?.start === slot.start" (click)="picked.set(slot)">
                  {{ slot.start | date: 'h:mm a' }}
                </button>
              } @empty {
                <p class="muted">No free times on this day. Try another day.</p>
              }
            </div>
          }
        </div>
      }

      @if (picked(); as p) {
        <div class="card step confirm">
          <div>
            <strong>{{ p.start | date: 'EEEE d MMMM, h:mm a' }}</strong> with {{ chosenStaff()?.name }}
            <textarea rows="2" placeholder="Anything we should know? (optional)" [(ngModel)]="notes"></textarea>
          </div>
          <button class="btn" [disabled]="busy()" (click)="confirm(s, p)">Request booking</button>
        </div>
      }
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
    }
  `,
  styles: `
    .step { margin-bottom: 16px; }
    .choices { display: flex; flex-wrap: wrap; gap: 8px; }
    .choice { border: 1px solid var(--border); background: #fff; border-radius: 8px; padding: 10px 14px; cursor: pointer;
      display: flex; flex-direction: column; align-items: flex-start; gap: 2px; font: inherit; }
    .choice.on { border-color: var(--primary); background: var(--primary-soft); }
    .days .choice { align-items: center; min-width: 72px; }
    .time { min-width: 90px; align-items: center; }
    .confirm { display: flex; justify-content: space-between; gap: 16px; align-items: flex-end; flex-wrap: wrap; }
    .confirm > div { flex: 1; display: flex; flex-direction: column; gap: 8px; }
  `,
})
export class BookPage {
  readonly serviceId = input.required<string>();
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  protected readonly days = Array.from({ length: 14 }, (_, i) => day(i));
  protected readonly service = signal<Service | null>(null);
  protected readonly staff = signal<Staff[]>([]);
  protected readonly staffId = signal<string | null>(null);
  protected readonly date = signal(this.days[0]);
  protected readonly slots = signal<Slot[]>([]);
  protected readonly loadingSlots = signal(false);
  protected readonly picked = signal<Slot | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly chosenStaff = computed(() => this.staff().find((s) => s._id === this.staffId()));
  protected notes = '';

  constructor() {
    effect(() => {
      const id = this.serviceId();
      this.api.service(id).subscribe((s) => this.service.set(s));
      this.api.staff(id).subscribe((list) => {
        this.staff.set(list);
        if (list.length === 1) this.staffId.set(list[0]._id);
      });
    });

    effect(() => {
      const staffId = this.staffId();
      const date = this.date();
      this.picked.set(null);
      if (!staffId) return;
      this.loadingSlots.set(true);
      this.api.availability(staffId, this.serviceId(), date).subscribe({
        next: (r) => {
          this.slots.set(r.slots);
          this.loadingSlots.set(false);
        },
        error: () => this.loadingSlots.set(false),
      });
    });
  }

  confirm(service: Service, slot: Slot) {
    this.busy.set(true);
    this.error.set('');
    this.api.book({ service: service._id, staff: this.staffId()!, start: slot.start, notes: this.notes || undefined }).subscribe({
      next: () => this.router.navigate(['/my-bookings']),
      error: (err: HttpErrorResponse) => {
        this.error.set(apiError(err));
        this.busy.set(false);
        // Someone may have taken the slot; refresh the list.
        this.date.set(this.date());
        this.staffId.set(this.staffId());
      },
    });
  }
}
