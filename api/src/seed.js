/** Demo data: npm run seed (uses MONGODB_URI). */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { config } from './config.js';
import { Booking } from './models/booking.js';
import { Service } from './models/service.js';
import { User } from './models/user.js';

await mongoose.connect(config.mongoUri);
await Promise.all([User.deleteMany({}), Service.deleteMany({}), Booking.deleteMany({})]);
await Booking.syncIndexes();

const passwordHash = await bcrypt.hash('Password@123', 10);
const [consult, followUp, physio, dental] = await Service.create([
  { name: 'General Consultation', description: 'First visit with a doctor.', durationMinutes: 30, price: 500 },
  { name: 'Follow-up Visit', description: 'Review of an earlier consultation.', durationMinutes: 15, price: 300 },
  { name: 'Physiotherapy Session', description: 'One-to-one session with a physiotherapist.', durationMinutes: 60, price: 900 },
  { name: 'Dental Cleaning', description: 'Scaling and polishing.', durationMinutes: 45, price: 1200 },
]);

const weekdays = (start, end) => [1, 2, 3, 4, 5].map((day) => ({ day, start, end }));
await User.create([
  { name: 'Clinic Admin', email: 'admin@bookwell.dev', role: 'admin', passwordHash },
  {
    name: 'Dr. Meera Shah',
    title: 'General Physician',
    email: 'meera@bookwell.dev',
    role: 'staff',
    passwordHash,
    services: [consult._id, followUp._id],
    workingHours: [...weekdays('10:00', '13:00'), ...weekdays('17:00', '20:00'), { day: 6, start: '10:00', end: '14:00' }],
  },
  {
    name: 'Rohan Desai',
    title: 'Physiotherapist',
    email: 'rohan@bookwell.dev',
    role: 'staff',
    passwordHash,
    services: [physio._id],
    workingHours: weekdays('09:00', '18:00'),
  },
  {
    name: 'Dr. Kavya Iyer',
    title: 'Dentist',
    email: 'kavya@bookwell.dev',
    role: 'staff',
    passwordHash,
    services: [dental._id, followUp._id],
    workingHours: [...weekdays('11:00', '19:00'), { day: 6, start: '11:00', end: '15:00' }],
  },
  { name: 'Demo Customer', email: 'customer@bookwell.dev', phone: '9876543210', role: 'customer', passwordHash },
]);

console.log('Seeded 4 services, 3 staff, 1 admin and 1 customer (password: Password@123)');
await mongoose.disconnect();
