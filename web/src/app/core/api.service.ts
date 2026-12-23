import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { Booking, BookingStatus, Service, Slot, Staff, Stats } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  services() {
    return this.http.get<Service[]>(`${this.base}/services`);
  }

  service(id: string) {
    return this.http.get<Service>(`${this.base}/services/${id}`);
  }

  createService(body: Omit<Service, '_id'>) {
    return this.http.post<Service>(`${this.base}/services`, body);
  }

  staff(serviceId?: string) {
    return this.http.get<Staff[]>(`${this.base}/staff`, { params: serviceId ? { service: serviceId } : {} });
  }

  availability(staffId: string, serviceId: string, date: string) {
    return this.http.get<{ slots: Slot[] }>(`${this.base}/staff/${staffId}/availability`, {
      params: { service: serviceId, date },
    });
  }

  bookings(params: { upcoming?: boolean; status?: BookingStatus } = {}) {
    const p: Record<string, string> = {};
    if (params.upcoming) p['upcoming'] = 'true';
    if (params.status) p['status'] = params.status;
    return this.http.get<Booking[]>(`${this.base}/bookings`, { params: p });
  }

  book(body: { service: string; staff: string; start: string; notes?: string }) {
    return this.http.post<Booking>(`${this.base}/bookings`, body);
  }

  setStatus(id: string, status: Exclude<BookingStatus, 'pending'>) {
    return this.http.patch<Booking>(`${this.base}/bookings/${id}/status`, { status });
  }

  stats() {
    return this.http.get<Stats>(`${this.base}/bookings/stats/summary`);
  }
}
