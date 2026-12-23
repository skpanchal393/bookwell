import mongoose from 'mongoose';

export const BOOKING_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];
/** Statuses that hold a time slot. */
export const ACTIVE_STATUSES = ['pending', 'confirmed'];

const bookingSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    status: { type: String, enum: BOOKING_STATUSES, default: 'pending' },
    price: { type: Number, required: true },
    notes: { type: String, default: '' },
    cancelledBy: { type: String, enum: ['customer', 'staff', 'admin', null], default: null },
  },
  { timestamps: true },
);

bookingSchema.index({ staff: 1, start: 1 });
// Stops two active bookings from starting at the same time for the same staff member,
// even if two requests race past the overlap check.
bookingSchema.index(
  { staff: 1, start: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ACTIVE_STATUSES } }, name: 'unique_active_slot' },
);

export const Booking = mongoose.model('Booking', bookingSchema);
