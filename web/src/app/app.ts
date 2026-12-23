import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/">BookWell</a>
      <nav>
        <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Services</a>
        @if (auth.is('customer')) {
          <a routerLink="/my-bookings" routerLinkActive="active">My bookings</a>
        }
        @if (auth.is('staff', 'admin')) {
          <a routerLink="/schedule" routerLinkActive="active">Schedule</a>
        }
        @if (auth.is('admin')) {
          <a routerLink="/admin" routerLinkActive="active">Admin</a>
        }
      </nav>
      @if (auth.user(); as user) {
        <span class="who">{{ user.name }} <span class="badge">{{ user.role }}</span></span>
        <button class="btn ghost" (click)="auth.logout()">Sign out</button>
      } @else {
        <a class="btn" routerLink="/login">Sign in</a>
      }
    </header>
    <main class="with-topbar"><router-outlet /></main>
  `,
  styleUrl: './app.scss',
})
export class App {
  protected readonly auth = inject(AuthService);
}
