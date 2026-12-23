import { Router } from 'express';
import { z } from 'zod';
import { notFound } from '../lib/errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Service } from '../models/service.js';

const router = Router();

const serviceSchema = z.object({
  name: z.string().trim().min(2),
  description: z.string().trim().max(500).optional(),
  durationMinutes: z.number().int().min(10).max(480),
  price: z.number().min(0),
  active: z.boolean().optional(),
});

router.get('/', async (_req, res) => {
  res.json(await Service.find({ active: true }).sort({ name: 1 }));
});

router.get('/:id', async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw notFound('Service');
  res.json(service);
});

router.post('/', requireAuth, requireRole('admin'), validate(serviceSchema), async (req, res) => {
  res.status(201).json(await Service.create(req.body));
});

router.patch('/:id', requireAuth, requireRole('admin'), validate(serviceSchema.partial()), async (req, res) => {
  const service = await Service.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!service) throw notFound('Service');
  res.json(service);
});

export default router;
