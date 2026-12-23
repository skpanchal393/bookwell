import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError, conflict } from '../lib/errors.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { User } from '../models/user.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2),
  email: z.email().toLowerCase(),
  phone: z.string().trim().regex(/^[0-9+\- ]{7,15}$/, 'Enter a valid phone number').optional(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const loginSchema = z.object({ email: z.email().toLowerCase(), password: z.string().min(1) });

// Public sign-up always creates a customer account.
router.post('/register', validate(registerSchema), async (req, res) => {
  const { password, ...rest } = req.body;
  if (await User.exists({ email: rest.email })) throw conflict('An account with this email already exists');
  const user = await User.create({ ...rest, role: 'customer', passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: signToken(user), user });
});

router.post('/login', validate(loginSchema), async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password');
  }
  res.json({ token: signToken(user), user });
});

router.get('/me', requireAuth, async (req, res) => {
  res.json(await User.findById(req.user.id).populate('services', 'name durationMinutes'));
});

export default router;
