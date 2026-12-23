import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { apiError } from '../core/auth.interceptor';
import { AuthService } from '../core/auth.service';
import { User } from '../core/models';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  template: `
    <div class="wrap">
      <form class="card" [formGroup]="form" (ngSubmit)="submit()">
        <div class="tabs">
          <button type="button" [class.on]="mode() === 'login'" (click)="mode.set('login')">Sign in</button>
          <button type="button" [class.on]="mode() === 'register'" (click)="mode.set('register')">Create account</button>
        </div>
        @if (mode() === 'register') {
          <div class="field"><label for="name">Full name</label><input id="name" formControlName="name" /></div>
          <div class="field"><label for="phone">Phone</label><input id="phone" formControlName="phone" /></div>
        }
        <div class="field"><label for="email">Email</label><input id="email" type="email" formControlName="email" /></div>
        <div class="field">
          <label for="password">Password</label><input id="password" type="password" formControlName="password" />
        </div>
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
        <button class="btn" type="submit" [disabled]="busy()">{{ mode() === 'login' ? 'Sign in' : 'Create account' }}</button>
        <p class="muted hint">Demo after seeding: customer&#64;bookwell.dev, meera&#64;bookwell.dev (staff), admin&#64;bookwell.dev</p>
      </form>
    </div>
  `,
  styles: `
    .wrap { display: grid; place-items: center; padding-top: 32px; }
    form { width: 100%; max-width: 380px; }
    form > .btn { width: 100%; }
    .tabs { display: flex; gap: 4px; margin-bottom: 16px; }
    .tabs button { flex: 1; border: 1px solid var(--border); background: #fff; padding: 8px; border-radius: 6px; cursor: pointer; font: inherit; }
    .tabs button.on { background: var(--primary-soft); color: var(--primary); border-color: var(--primary); }
    .hint { font-size: 12px; margin-top: 16px; }
  `,
})
export class LoginPage {
  readonly returnUrl = input<string>();
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly mode = signal<'login' | 'register'>('login');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [''],
    phone: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  submit() {
    if (this.form.invalid) {
      this.error.set('Enter a valid email and a password of at least 8 characters.');
      return;
    }
    const { name, phone, email, password } = this.form.getRawValue();
    const request =
      this.mode() === 'login'
        ? this.auth.login(email, password)
        : this.auth.register({ name, email, password, ...(phone ? { phone } : {}) });

    this.busy.set(true);
    this.error.set('');
    request.subscribe({
      next: ({ user }: { user: User }) => this.router.navigateByUrl(this.returnUrl() ?? this.auth.homeFor(user.role)),
      error: (err: HttpErrorResponse) => {
        this.error.set(apiError(err));
        this.busy.set(false);
      },
    });
  }
}
