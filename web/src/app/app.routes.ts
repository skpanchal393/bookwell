import { Routes } from '@angular/router';
import { roleGuard } from './core/guards';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home').then((m) => m.HomePage) },
  { path: 'login', loadComponent: () => import('./pages/login').then((m) => m.LoginPage) },
  {
    path: 'book/:serviceId',
    canActivate: [roleGuard],
    data: { roles: ['customer'] },
    loadComponent: () => import('./pages/book').then((m) => m.BookPage),
  },
  {
    path: 'my-bookings',
    canActivate: [roleGuard],
    data: { roles: ['customer'] },
    loadComponent: () => import('./pages/bookings').then((m) => m.BookingsPage),
  },
  {
    path: 'schedule',
    canActivate: [roleGuard],
    data: { roles: ['staff', 'admin'] },
    loadComponent: () => import('./pages/bookings').then((m) => m.BookingsPage),
  },
  {
    path: 'admin',
    canActivate: [roleGuard],
    data: { roles: ['admin'] },
    loadComponent: () => import('./pages/admin').then((m) => m.AdminPage),
  },
  { path: '**', redirectTo: '' },
];
