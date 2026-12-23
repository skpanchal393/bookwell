/**
 * API tests against a real MongoDB. Set MONGODB_TEST_URI to run them
 * (CI starts a MongoDB service); they are skipped otherwise.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Booking } from '../src/models/booking.js';
import { Service } from '../src/models/service.js';
import { User } from '../src/models/user.js';

const uri = process.env.MONGODB_TEST_URI;

/** Next Monday (IST) as YYYY-MM-DD, at least two days away. */
function nextMonday() {
  const d = new Date(Date.now() + 2 * 86_400_000);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

describe('BookWell API', { skip: !uri && 'MONGODB_TEST_URI not set' }, () => {
  const app = createApp();
  const tokens = {};
  let service;
  let staff;
  const date = nextMonday();

  before(async () => {
    await mongoose.connect(uri);
    await mongoose.connection.dropDatabase();
    await Booking.syncIndexes();

    const passwordHash = await bcrypt.hash('Password@123', 4);
    service = await Service.create({ name: 'Consultation', durationMinutes: 30, price: 500 });
    staff = await User.create({
      name: 'Dr Test',
      email: 'staff@test.dev',
      role: 'staff',
      passwordHash,
      services: [service._id],
      workingHours: [{ day: 1, start: '10:00', end: '11:00' }],
    });
    await User.create({ name: 'Admin', email: 'admin@test.dev', role: 'admin', passwordHash });

    for (const who of ['staff', 'admin']) {
      const res = await request(app).post('/api/auth/login').send({ email: `${who}@test.dev`, password: 'Password@123' });
      tokens[who] = res.body.token;
    }
    for (const who of ['alice', 'bob']) {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: who, email: `${who}@test.dev`, password: 'Password@123' })
        .expect(201);
      assert.equal(res.body.user.role, 'customer');
      assert.equal(res.body.user.passwordHash, undefined);
      tokens[who] = res.body.token;
    }
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  const as = (who) => ({ Authorization: `Bearer ${tokens[who]}` });

  it('lists public services and free slots', async () => {
    const services = await request(app).get('/api/services').expect(200);
    assert.equal(services.body.length, 1);

    const res = await request(app).get(`/api/staff/${staff.id}/availability?service=${service.id}&date=${date}`).expect(200);
    assert.equal(res.body.slots.length, 2); // 10:00 and 10:30
  });

  it('books a slot, then refuses the same slot for someone else', async () => {
    const start = `${date}T10:00:00+05:30`;
    const booking = await request(app)
      .post('/api/bookings')
      .set(as('alice'))
      .send({ service: service.id, staff: staff.id, start })
      .expect(201);
    assert.equal(booking.body.status, 'pending');
    assert.equal(booking.body.price, 500);

    await request(app).post('/api/bookings').set(as('bob')).send({ service: service.id, staff: staff.id, start }).expect(409);

    const res = await request(app).get(`/api/staff/${staff.id}/availability?service=${service.id}&date=${date}`).expect(200);
    assert.equal(res.body.slots.length, 1);
  });

  it('rejects times outside working hours and staff booking for themselves', async () => {
    await request(app)
      .post('/api/bookings')
      .set(as('bob'))
      .send({ service: service.id, staff: staff.id, start: `${date}T15:00:00+05:30` })
      .expect(409);
    await request(app)
      .post('/api/bookings')
      .set(as('staff'))
      .send({ service: service.id, staff: staff.id, start: `${date}T10:30:00+05:30` })
      .expect(403);
  });

  it('applies role rules to status changes', async () => {
    const [booking] = (await request(app).get('/api/bookings').set(as('alice')).expect(200)).body;

    // Another customer cannot see or touch it.
    assert.equal((await request(app).get('/api/bookings').set(as('bob'))).body.length, 0);
    await request(app).patch(`/api/bookings/${booking._id}/status`).set(as('bob')).send({ status: 'cancelled' }).expect(404);

    // A customer cannot confirm their own booking; staff can.
    await request(app).patch(`/api/bookings/${booking._id}/status`).set(as('alice')).send({ status: 'confirmed' }).expect(400);
    await request(app).patch(`/api/bookings/${booking._id}/status`).set(as('staff')).send({ status: 'confirmed' }).expect(200);

    // Customer cancels (more than 2 hours ahead), and the slot is free again.
    const res = await request(app).patch(`/api/bookings/${booking._id}/status`).set(as('alice')).send({ status: 'cancelled' }).expect(200);
    assert.equal(res.body.cancelledBy, 'customer');
    const slots = await request(app).get(`/api/staff/${staff.id}/availability?service=${service.id}&date=${date}`);
    assert.equal(slots.body.slots.length, 2);
  });

  it('keeps admin-only routes closed to others', async () => {
    await request(app).post('/api/services').set(as('alice')).send({ name: 'X', durationMinutes: 30, price: 1 }).expect(403);
    await request(app).get('/api/bookings/stats/summary').set(as('staff')).expect(403);
    const stats = await request(app).get('/api/bookings/stats/summary').set(as('admin')).expect(200);
    assert.equal(stats.body.byStatus.cancelled, 1);
  });

  it('validates input', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'x', email: 'bad', password: '1' }).expect(400);
    assert.ok(res.body.details.length >= 2);
    await request(app).get('/api/bookings').expect(401);
  });
});
