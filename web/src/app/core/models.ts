export type Role = 'admin' | 'staff' | 'customer';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
}

export interface Service {
  _id: string;
  name: string;
  description: string;
  durationMinutes: number;
  price: number;
}

export interface Staff {
  _id: string;
  name: string;
  title?: string;
  services: { _id: string; name: string }[];
}

export interface Slot {
  start: string;
  end: string;
}

export interface Booking {
  _id: string;
  start: string;
  end: string;
  status: BookingStatus;
  price: number;
  notes: string;
  cancelledBy: Role | null;
  service: { _id: string; name: string; durationMinutes: number };
  staff: { _id: string; name: string; title?: string };
  customer: { _id: string; name: string; email: string; phone?: string };
}

export interface Stats {
  byStatus: Partial<Record<BookingStatus, number>>;
  revenueThisMonth: number;
  upcoming: number;
  topServices: { name: string; bookings: number }[];
}
