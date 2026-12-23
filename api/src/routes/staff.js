import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { atTime, freeSlots, toMinutes } from '../lib/slots.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ACTIVE_STATUSES, Booking } from '../models/booking.js';
import { Service } from '../models/service.js';
import { User } from '../models/user.js';

const router = Router();

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');

const hoursSchema = z
  .array(z.object({ day: z.number().int().min(0).max(6), start: hhmm, end: hhmm }))
  .refine((blocks) => blocks.every((b) => toMinutes(b.start) < toMinutes(b.end)), 'Start must be before end');

const staffSchema = z.object({
  name: z.string().trim().min(2),
  email: z.email().toLowerCase(),
  password: z.string().min(8),
  title: z.string().trim().optional(),
  services: z.array(objectId).default([]),
  workingHours: hoursSchema.default([]),
});

const updateSchema = z.object({
  title: z.string().trim().optional(),
  services: z.array(objectId).optional(),
  workingHours: hoursSchema.optional(),
});

const availabilitySchema = z.object({
  service: objectId,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
});

/** Public: staff members, optionally only those offering a service. */
router.get('/', async (req, res) => {
  const filter = { role: 'staff' };
  if (typeof req.query.service === 'string') filter.services = req.query.service;
  res.json(await User.find(filter).select('name title services workingHours').populate('services', 'name'));
});

/** Public: free start times for a staff member, service and day. */
router.get('/:id/availability', validate(availabilitySchema, 'query'), async (req, res) => {
  const { service: serviceId, date } = req.validatedQuery;
  const [staff, service] = await Promise.all([
    User.findOne({ _id: req.params.id, role: 'staff' }),
    Service.findOne({ _id: serviceId, active: true }),
  ]);
  if (!staff) throw notFound('Staff member');
  if (!service) throw notFound('Service');
  if (!staff.services.some((s) => s.equals(service._id))) throw badRequest('This staff member does not offer that service');

  const dayStart = atTime(date, '00:00', config.tzOffset);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60_000);
  const busy = await Booking.find({
    staff: staff._id,
    status: { $in: ACTIVE_STATUSES },
    start: { $lt: dayEnd },
    end: { $gt: dayStart },
  }).select('start end');

  const slots = freeSlots({
    date,
    workingHours: staff.workingHours,
    durationMinutes: service.durationMinutes,
    busy,
    offset: config.tzOffset,
  });
  res.json({ date, staff: staff._id, service: service._id, slots });
});

router.post('/', requireAuth, requireRole('admin'), validate(staffSchema), async (req, res) => {
  const { password, ...rest } = req.body;
  if (await User.exists({ email: rest.email })) throw conflict('An account with this email already exists');
  const staff = await User.create({ ...rest, role: 'staff', passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json(staff);
});

/** Admins can edit anyone; staff can edit their own hours and services. */
router.patch('/:id', requireAuth, requireRole('admin', 'staff'), validate(updateSchema), async (req, res) => {
  if (req.user.role === 'staff' && req.user.id !== req.params.id) {
    throw badRequest('Staff can only change their own schedule');
  }
  const staff = await User.findOneAndUpdate({ _id: req.params.id, role: 'staff' }, req.body, {
    new: true,
    runValidators: true,
  });
  if (!staff) throw notFound('Staff member');
  res.json(staff);
});

export default router;
