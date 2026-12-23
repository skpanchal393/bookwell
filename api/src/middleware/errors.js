import mongoose from 'mongoose';
import { HttpError } from '../lib/errors.js';

export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: `Invalid ${err.path}` });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ message: 'This already exists or the slot was just taken' });
  }
  console.error(err);
  res.status(500).json({ message: 'Something went wrong' });
}
