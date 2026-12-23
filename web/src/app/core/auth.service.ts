import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Role, User } from './models';

const KEY = 'bookwell.session';

interface Session {
  token: string;
  user: User;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = signal<Session | null>(this.read());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);

  is(...roles: Role[]) {
    const u = this.user();
    return !!u && roles.includes(u.role);
  }

  login(email: string, password: string) {
    return this.http.post<Session>(`${environment.apiUrl}/auth/login`, { email, password }).pipe(tap((s) => this.save(s)));
  }

  register(body: { name: string; email: string; phone?: string; password: string }) {
    return this.http.post<Session>(`${environment.apiUrl}/auth/register`, body).pipe(tap((s) => this.save(s)));
  }

  logout() {
    localStorage.removeItem(KEY);
    this.session.set(null);
    this.router.navigate(['/']);
  }

  /** Where each role lands after signing in. */
  homeFor(role: Role) {
    return role === 'customer' ? '/my-bookings' : role === 'staff' ? '/schedule' : '/admin';
  }

  private save(s: Session) {
    localStorage.setItem(KEY, JSON.stringify(s));
    this.session.set(s);
  }

  private read(): Session | null {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch {
      return null;
    }
  }
}
