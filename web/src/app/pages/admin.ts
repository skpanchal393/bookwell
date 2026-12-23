import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { apiError } from '../core/auth.interceptor';
import { Service, Stats } from '../core/models';

@Component({
  selector: 'app-admin',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink],
  template: `
    <div class="toolbar"><h1>Admin</h1><a class="btn ghost" routerLink="/schedule">All bookings</a></div>
    @if (stats(); as s) {
      <div class="grid">
        <div class="card"><div class="muted">Upcoming</div><div class="num">{{ s.upcoming }}</div></div>
        <div class="card"><div class="muted">Waiting for approval</div><div class="num">{{ s.byStatus.pending ?? 0 }}</div></div>
        <div class="card"><div class="muted">Completed</div><div class="num">{{ s.byStatus.completed ?? 0 }}</div></div>
        <div class="card">
          <div class="muted">Revenue this month</div><div class="num">{{ s.revenueThisMonth | currency: 'INR' : 'symbol' : '1.0-0' }}</div>
        </div>
      </div>
      @if (s.topServices.length) {
        <div class="card section">
          <h2>Most booked services</h2>
          @for (t of s.topServices; track t.name) {
            <div class="row-between"><span>{{ t.name }}</span><strong>{{ t.bookings }}</strong></div>
          }
        </div>
      }
    }

    <div class="card section">
      <h2>Services</h2>
      <table>
        <thead><tr><th>Name</th><th>Duration</th><th>Price</th></tr></thead>
        <tbody>
          @for (s of services(); track s._id) {
            <tr><td>{{ s.name }}</td><td>{{ s.durationMinutes }} min</td><td>{{ s.price | currency: 'INR' : 'symbol' : '1.0-0' }}</td></tr>
          }
        </tbody>
      </table>
      <form class="row add" [formGroup]="form" (ngSubmit)="add()">
        <div class="grow"><label for="sname">New service</label><input id="sname" formControlName="name" /></div>
        <div><label for="dur">Minutes</label><input id="dur" type="number" formControlName="durationMinutes" /></div>
        <div><label for="price">Price (₹)</label><input id="price" type="number" formControlName="price" /></div>
        <button class="btn" type="submit" [disabled]="form.invalid">Add</button>
      </form>
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
    </div>
  `,
  styles: `
    .num { font-size: 24px; font-weight: 700; margin-top: 4px; }
    .section { margin-top: 16px; }
    .row-between { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--border); }
    .add { margin-top: 16px; }
    .grow { flex: 1; min-width: 180px; }
  `,
})
export class AdminPage {
  private readonly api = inject(ApiService);
  protected readonly stats = signal<Stats | null>(null);
  protected readonly services = signal<Service[]>([]);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    durationMinutes: [30, [Validators.required, Validators.min(10)]],
    price: [0, [Validators.required, Validators.min(0)]],
  });

  constructor() {
    this.api.stats().subscribe((s) => this.stats.set(s));
    this.loadServices();
  }

  loadServices() {
    this.api.services().subscribe((s) => this.services.set(s));
  }

  add() {
    this.api.createService({ ...this.form.getRawValue(), description: '' }).subscribe({
      next: () => {
        this.form.reset({ name: '', durationMinutes: 30, price: 0 });
        this.loadServices();
      },
      error: (err: HttpErrorResponse) => this.error.set(apiError(err)),
    });
  }
}
