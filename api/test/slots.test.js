import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { atTime, dayOfWeek, freeSlots, overlaps } from '../src/lib/slots.js';

const IST = '+05:30';
const monday = '2030-01-07';
const hours = [{ day: 1, start: '10:00', end: '12:00' }];
const past = new Date('2020-01-01T00:00:00Z');

describe('slots', () => {
  it('knows the day of week of a calendar date', () => {
    assert.equal(dayOfWeek(monday), 1);
    assert.equal(dayOfWeek('2030-01-06'), 0);
  });

  it('builds times in the business time zone', () => {
    assert.equal(atTime(monday, '10:00', IST).toISOString(), '2030-01-07T04:30:00.000Z');
  });

  it('detects overlapping ranges but not touching ones', () => {
    const t = (h) => new Date(`2030-01-07T${h}:00Z`);
    assert.equal(overlaps(t('10:00'), t('11:00'), t('10:30'), t('11:30')), true);
    assert.equal(overlaps(t('10:00'), t('11:00'), t('11:00'), t('12:00')), false);
  });

  it('lists every start that fits inside working hours', () => {
    const slots = freeSlots({ date: monday, workingHours: hours, durationMinutes: 60, busy: [], offset: IST, now: past });
    assert.deepEqual(
      slots.map((s) => s.start.toISOString()),
      ['2030-01-07T04:30:00.000Z', '2030-01-07T05:00:00.000Z', '2030-01-07T05:30:00.000Z'],
    );
  });

  it('skips slots that clash with existing bookings', () => {
    const busy = [{ start: atTime(monday, '10:30', IST), end: atTime(monday, '11:00', IST) }];
    const slots = freeSlots({ date: monday, workingHours: hours, durationMinutes: 30, busy, offset: IST, now: past });
    assert.deepEqual(
      slots.map((s) => s.start.toISOString().slice(11, 16)),
      ['04:30', '05:30', '06:00'], // 10:00, 11:00, 11:30 IST
    );
  });

  it('returns nothing on a day off or for slots already in the past', () => {
    assert.equal(freeSlots({ date: '2030-01-06', workingHours: hours, durationMinutes: 30, busy: [], offset: IST, now: past }).length, 0);
    const now = atTime(monday, '11:15', IST);
    const slots = freeSlots({ date: monday, workingHours: hours, durationMinutes: 30, busy: [], offset: IST, now });
    assert.deepEqual(slots.map((s) => s.start.toISOString().slice(11, 16)), ['06:00']);
  });
});
