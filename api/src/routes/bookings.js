import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { freeSlots } from '../lib/slots.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ACTIVE_STATUSES, Booking } from '../models/booking.js';
import { Service } from '../models/service.js';
import { User } from '../models/user.js';

const router = Router();
router.use(requireAuth);

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const createSchema = z.object({
  service: objectId,
  staff: objectId,
  start: z.iso.datetime({ offset: true }).transform((s) => new Date(s)),
  notes: z.string().trim().max(500).optional(),
});

const statusSchema = z.object({ status: z.enum(['confirmed', 'completed', 'cancelled']) });

/** Which status changes each role may make. */
const TRANSITIONS = {
  customer: { pending: ['cancelled'], confirmed: ['cancelled'] },
  staff: { pending: ['confirmed', 'cancelled'], confirmed: ['completed', 'cancelled'] },
  admin: { pending: ['confirmed', 'cancelled'], confirmed: ['completed', 'cancelled'] },
};

const populate = (q) =>
  q.populate('service', 'name durationMinutes').populate('staff', 'name title').populate('customer', 'name email phone');

router.get('/', async (req, res) => {
  const filter = {};
  if (req.user.role === 'customer') filter.customer = req.user.id;
  if (req.user.role === 'staff') filter.staff = req.user.id;
  if (typeof req.query.status === 'string') filter.status = req.query.status;
  if (req.query.upcoming === 'true') filter.start = { $gte: new Date() };
  res.json(await populate(Booking.find(filter).sort({ start: req.query.upcoming === 'true' ? 1 : -1 }).limit(200)));
});

router.post('/', requireRole('customer'), validate(createSchema), async (req, res) => {
  const { service: serviceId, staff: staffId, start, notes } = req.body;
  const [service, staff] = await Promise.all([
    Service.findOne({ _id: serviceId, active: true }),
    User.findOne({ _id: staffId, role: 'staff' }),
  ]);
  if (!service) throw notFound('Service');
  if (!staff) throw notFound('Staff member');
  if (!staff.services.some((s) => s.equals(service._id))) throw badRequest('This staff member does not offer that service');

  // Re-check against the live schedule: the requested start must be one of the free slots.
  const date = new Date(start.getTime() + offsetMinutes(config.tzOffset) * 60_000).toISOString().slice(0, 10);
  const end = new Date(start.getTime() + service.durationMinutes * 60_000);
  const busy = await Booking.find({ staff: staff._id, status: { $in: ACTIVE_STATUSES }, start: { $lt: end }, end: { $gt: start } }).select('start end');
  const slots = freeSlots({ date, workingHours: staff.workingHours, durationMinutes: service.durationMinutes, busy, offset: config.tzOffset });
  if (!slots.some((s) => s.start.getTime() === start.getTime())) throw conflict('That time is no longer available');

  const booking = await Booking.create({
    customer: req.user.id,
    staff: staff._id,
    service: service._id,
    start,
    end,
    price: service.price,
    notes: notes ?? '',
  });
  res.status(201).json(await populate(Booking.findById(booking._id)));
});

router.patch('/:id/status', validate(statusSchema), async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw notFound('Booking');

  const { role, id } = req.user;
  if (role === 'customer' && !booking.customer.equals(id)) throw notFound('Booking');
  if (role === 'staff' && !booking.staff.equals(id)) throw forbidden();

  const allowed = TRANSITIONS[role]?.[booking.status] ?? [];
  if (!allowed.includes(req.body.status)) {
    throw badRequest(`A ${booking.status} booking cannot be marked ${req.body.status}`);
  }
  if (role === 'customer') {
    const hoursLeft = (booking.start.getTime() - Date.now()) / 3_600_000;
    if (hoursLeft < config.cancelCutoffHours) {
      throw badRequest(`Bookings can only be cancelled up to ${config.cancelCutoffHours} hours before the start`);
    }
  }

  booking.status = req.body.status;
  if (req.body.status === 'cancelled') booking.cancelledBy = role;
  await booking.save();
  res.json(await populate(Booking.findById(booking._id)));
});

/** Admin dashboard numbers. */
router.get('/stats/summary', requireRole('admin'), async (_req, res) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const [byStatus, revenue, upcoming, topServices] = await Promise.all([
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Booking.aggregate([
      { $match: { status: 'completed', start: { $gte: monthStart } } },
      { $group: { _id: null, total: { $sum: '$price' } } },
    ]),
    Booking.countDocuments({ status: { $in: ACTIVE_STATUSES }, start: { $gte: now } }),
    Booking.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      { $group: { _id: '$service', bookings: { $sum: 1 } } },
      { $sort: { bookings: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'services', localField: '_id', foreignField: '_id', as: 'service' } },
      { $project: { _id: 0, name: { $first: '$service.name' }, bookings: 1 } },
    ]),
  ]);
  res.json({
    byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    revenueThisMonth: revenue[0]?.total ?? 0,
    upcoming,
    topServices,
  });
});

function offsetMinutes(offset) {
  const sign = offset.startsWith('-') ? -1 : 1;
  const [h, m] = offset.slice(1).split(':').map(Number);
  return sign * (h * 60 + m);
}

export default router;
