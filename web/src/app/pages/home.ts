import { CurrencyPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-home',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <section class="hero">
      <h1>Book an appointment in under a minute</h1>
      <p class="muted">Pick a service, choose who you want to see and grab a free slot. You'll get a confirmation once the clinic approves it.</p>
    </section>
    <div class="grid">
      @for (s of services(); track s._id) {
        <article class="card service">
          <h2>{{ s.name }}</h2>
          <p class="muted">{{ s.description }}</p>
          <div class="meta">
            <span>{{ s.durationMinutes }} min</span>
            <strong>{{ s.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
          </div>
          @if (!auth.is('staff', 'admin')) {
            <a class="btn" [routerLink]="['/book', s._id]">Book</a>
          }
        </article>
      } @empty {
        <p class="muted">Loading services…</p>
      }
    </div>
  `,
  styles: `
    .hero { margin: 8px 0 24px; max-width: 640px; }
    .hero h1 { font-size: 26px; }
    .service { display: flex; flex-direction: column; gap: 8px; }
    .service h2 { margin: 0; }
    .service p { flex: 1; margin: 0; }
    .meta { display: flex; justify-content: space-between; }
    .service .btn { text-align: center; }
  `,
})
export class HomePage {
  protected readonly auth = inject(AuthService);
  protected readonly services = toSignal(inject(ApiService).services(), { initialValue: [] });
}
