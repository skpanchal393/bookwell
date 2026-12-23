import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/bookwell',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  corsOrigin: (process.env.CORS_ORIGIN ?? 'http://localhost:4200').split(','),
  // Business time zone offset used for working hours (IST).
  tzOffset: process.env.TZ_OFFSET ?? '+05:30',
  // Customers can cancel up to this many hours before the appointment.
  cancelCutoffHours: Number(process.env.CANCEL_CUTOFF_HOURS ?? 2),
};
