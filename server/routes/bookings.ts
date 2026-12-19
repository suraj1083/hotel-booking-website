import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { dbRepo } from '../db.ts';
import {
  requireAdmin,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import type { BookingStatus } from '../models.ts';
import {
  computeNights,
  formatDateOnly,
  isPlainString,
  parseIsoDateOnly,
  parsePositiveInt,
  todayUtcDateOnly,
} from '../validation.ts';

const router = Router();
const VALID_BOOKING_STATUSES: BookingStatus[] = [
  'Pending Payment',
  'Confirmed',
  'Checked In',
  'Completed',
  'Cancelled',
];

function generateUniqueBookingId(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AUR-${year}-${suffix}`;
}

function generateDemoTransactionId(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DEMO-UPI-${year}-${suffix}`;
}

function buildDemoQrPayload(bookingId: string, totalPrice: number): string {
  // Plain text ONLY — never uses upi://, real UPI IDs, or bank accounts.
  return `DEMO ONLY - NOT REAL | REF:${bookingId} | AMOUNT:INR ${totalPrice} | NO REAL MONEY`;
}

router.get('/payment-config', (_req: Request, res: Response) => {
  res.json({
    mode: 'demo_upi',
    currency: 'INR',
    demoUpiEnabled: true,
  });
});

// Create a DEMO UPI QR reservation (completely simulated — no real payment gateway)
router.post('/demo-upi-intent', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const { roomId, checkIn, checkOut, guestsCount, specialRequests, guestPhone } = req.body ?? {};

    if (!isPlainString(roomId, 3, 120)) {
      res.status(400).json({ error: 'Valid suite selection is required.' });
      return;
    }

    const checkInDate = parseIsoDateOnly(checkIn);
    const checkOutDate = parseIsoDateOnly(checkOut);
    if (!checkInDate || !checkOutDate) {
      res.status(400).json({
        error: 'Valid check-in and check-out dates (YYYY-MM-DD) are required.',
      });
      return;
    }

    if (checkInDate < todayUtcDateOnly()) {
      res.status(400).json({ error: 'Check-in date cannot be in the past.' });
      return;
    }

    const nights = computeNights(checkInDate, checkOutDate);
    if (nights < 1 || nights > 60) {
      res.status(400).json({ error: 'Stay duration must be between 1 and 60 nights.' });
      return;
    }

    const guests = parsePositiveInt(guestsCount, 1, 12);
    if (!guests) {
      res.status(400).json({ error: 'Please specify a valid number of guests.' });
      return;
    }

    const room = await dbRepo.findRoomById(roomId.trim());
    if (!room) {
      res.status(404).json({ error: 'Selected suite was not found.' });
      return;
    }

    if (!room.isAvailable) {
      res.status(409).json({
        error: `${room.name} is currently closed for reservations by hotel management.`,
      });
      return;
    }

    if (guests > room.maxGuests) {
      res.status(400).json({
        error: `${room.name} accommodates a maximum of ${room.maxGuests} guests.`,
      });
      return;
    }

    const overlapping = await dbRepo.countOverlappingActiveBookings(
      room.id,
      checkInDate,
      checkOutDate
    );
    if (overlapping >= room.totalUnits) {
      res.status(409).json({
        error: `No units of ${room.name} remain available between ${formatDateOnly(
          checkInDate
        )} and ${formatDateOnly(checkOutDate)}.`,
      });
      return;
    }

    const cleanNotes = isPlainString(specialRequests, 0, 600) ? specialRequests.trim() : '';
    const cleanPhone =
      typeof guestPhone === 'string' && guestPhone.trim()
        ? guestPhone.trim().slice(0, 40)
        : user.phone || '';

    const totalPrice = nights * room.pricePerNight;
    const bookingId = generateUniqueBookingId();

    const booking = await dbRepo.createBooking({
      bookingId,
      userId: user.id,
      guestName: user.name,
      guestEmail: user.email,
      guestPhone: cleanPhone,
      roomId: room.id,
      roomName: room.name,
      roomCategory: room.category,
      roomImageUrl: room.imageUrl,
      checkIn: formatDateOnly(checkInDate),
      checkOut: formatDateOnly(checkOutDate),
      nights,
      guestsCount: guests,
      pricePerNight: room.pricePerNight,
      totalPrice,
      specialRequests: cleanNotes,
      status: 'Pending Payment',
      paymentStatus: 'unpaid',
      paymentMethod: 'demo_upi',
      isDemoPayment: true,
      demoTransactionId: '',
      amountPaid: 0,
      currency: 'inr',
      paidAt: null,
    });

    res.status(201).json({
      booking,
      demoQrPayload: buildDemoQrPayload(booking.bookingId, booking.totalPrice),
      isDemo: true,
    });
  } catch (error) {
    console.error('Create demo UPI booking error:', error);
    res.status(500).json({ error: 'Unable to initialize DEMO UPI QR payment screen.' });
  }
});

router.post(
  '/:bookingId/demo-upi-resume',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const bookingId = req.params.bookingId.trim();
      const booking = await dbRepo.findBookingByBookingId(bookingId);
      if (!booking) {
        res.status(404).json({ error: 'Reservation not found.' });
        return;
      }

      if (booking.userId !== req.user!.id && req.user!.role !== 'admin') {
        res.status(403).json({ error: 'You do not have permission to access this reservation.' });
        return;
      }

      if (booking.status !== 'Pending Payment' || booking.paymentStatus === 'paid') {
        res.status(409).json({ error: 'This demo reservation is already settled or closed.' });
        return;
      }

      res.json({
        booking,
        demoQrPayload: buildDemoQrPayload(booking.bookingId, booking.totalPrice),
        isDemo: true,
      });
    } catch (error) {
      console.error('Resume demo UPI booking error:', error);
      res.status(500).json({ error: 'Unable to reopen DEMO UPI QR payment screen.' });
    }
  }
);

router.post(
  '/:bookingId/demo-upi-simulate',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const bookingId = req.params.bookingId.trim();
      const outcome = req.body?.outcome;
      if (outcome !== 'success' && outcome !== 'failed') {
        res.status(400).json({ error: 'Simulation outcome must be "success" or "failed".' });
        return;
      }

      const booking = await dbRepo.findBookingByBookingId(bookingId);
      if (!booking) {
        res.status(404).json({ error: 'Reservation not found.' });
        return;
      }

      if (booking.userId !== req.user!.id && req.user!.role !== 'admin') {
        res.status(403).json({ error: 'You do not have permission to update this reservation.' });
        return;
      }

      if (booking.status !== 'Pending Payment' || booking.paymentStatus === 'paid') {
        res.status(409).json({ error: 'This demo reservation has already been settled or closed.' });
        return;
      }

      if (outcome === 'success') {
        const room = await dbRepo.findRoomById(booking.roomId);
        if (!room || !room.isAvailable) {
          res.status(409).json({ error: 'This suite is no longer open for booking.' });
          return;
        }
        const checkInDate = parseIsoDateOnly(booking.checkIn)!;
        const checkOutDate = parseIsoDateOnly(booking.checkOut)!;
        const overlapping = await dbRepo.countOverlappingActiveBookings(
          room.id,
          checkInDate,
          checkOutDate,
          booking.bookingId
        );
        if (overlapping >= room.totalUnits) {
          res.status(409).json({
            error: 'No units of this suite remain available for those dates.',
          });
          return;
        }
      }

      const demoTransactionId = generateDemoTransactionId();
      const updated = await dbRepo.updateBookingDemoOutcome(
        booking.bookingId,
        outcome,
        demoTransactionId
      );

      if (!updated) {
        res.status(409).json({ error: 'Unable to update demo reservation status.' });
        return;
      }

      res.json({
        booking: updated,
        simulated: true,
        outcome,
        notice:
          outcome === 'success'
            ? 'DEMO ONLY – NOT REAL: Simulated UPI payment success recorded in MongoDB.'
            : 'DEMO ONLY – NOT REAL: Simulated UPI payment failure recorded in MongoDB.',
      });
    } catch (error) {
      console.error('Simulate demo UPI payment error:', error);
      res.status(500).json({ error: 'Unable to record simulated demo payment.' });
    }
  }
);

router.get('/my', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const bookings = await dbRepo.listBookingsByUser(req.user!.id);
    res.json({ bookings });
  } catch (error) {
    console.error('Fetch customer bookings error:', error);
    res.status(500).json({ error: 'Unable to retrieve your reservations.' });
  }
});

router.patch('/:bookingId/cancel', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const bookingId = req.params.bookingId.trim();
    const booking = await dbRepo.findBookingByBookingId(bookingId);
    if (!booking) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }

    if (booking.userId !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'You do not have permission to modify this reservation.' });
      return;
    }

    if (booking.status !== 'Confirmed' && booking.status !== 'Pending Payment') {
      res.status(409).json({
        error: `Only Confirmed or Pending Payment reservations can be cancelled (current status: ${booking.status}).`,
      });
      return;
    }

    const updated = await dbRepo.updateBookingStatus(bookingId, 'Cancelled');
    res.json({ booking: updated });
  } catch (error) {
    console.error('Cancel booking error:', error);
    res.status(500).json({ error: 'Unable to cancel reservation.' });
  }
});

// Admin endpoints mounted under /api/admin/bookings
export const adminBookingsRouter = Router();

adminBookingsRouter.get('/', requireAuth, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const bookings = await dbRepo.listAllBookings();
    const demoRevenue = bookings
      .filter((b) => b.paymentStatus === 'paid' && b.status !== 'Cancelled')
      .reduce((acc, b) => acc + (b.amountPaid || b.totalPrice), 0);

    const activeReservations = bookings.filter(
      (b) => b.status === 'Confirmed' || b.status === 'Checked In'
    ).length;

    res.json({
      bookings,
      summary: {
        totalBookings: bookings.length,
        activeReservations,
        demoRevenue,
      },
    });
  } catch (error) {
    console.error('Admin bookings error:', error);
    res.status(500).json({ error: 'Unable to retrieve reservations.' });
  }
});

adminBookingsRouter.patch(
  '/:bookingId/status',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const bookingId = req.params.bookingId.trim();
      const status = req.body?.status;
      if (typeof status !== 'string' || !VALID_BOOKING_STATUSES.includes(status as BookingStatus)) {
        res.status(400).json({ error: 'Invalid booking status value.' });
        return;
      }

      const existing = await dbRepo.findBookingByBookingId(bookingId);
      if (!existing) {
        res.status(404).json({ error: 'Reservation not found.' });
        return;
      }

      if (
        (status === 'Confirmed' || status === 'Checked In') &&
        existing.paymentStatus !== 'paid'
      ) {
        res.status(409).json({
          error:
            'Reservations cannot be marked Confirmed or Checked In until the DEMO UPI payment simulation succeeds.',
        });
        return;
      }

      const updated = await dbRepo.updateBookingStatus(bookingId, status as BookingStatus);
      res.json({ booking: updated });
    } catch (error) {
      console.error('Update booking status error:', error);
      res.status(500).json({ error: 'Unable to update reservation status.' });
    }
  }
);

export default router;
