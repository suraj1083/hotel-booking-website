import { Router, type Request, type Response } from 'express';
import { dbRepo } from '../db.ts';
import {
  requireAdmin,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import type { RoomCategory } from '../models.ts';
import {
  computeNights,
  isPlainString,
  isSafeAssetOrHttpsUrl,
  parseIsoDateOnly,
  parsePositiveInt,
  slugify,
  todayUtcDateOnly,
} from '../validation.ts';

const router = Router();
const VALID_CATEGORIES: RoomCategory[] = [
  'Penthouse',
  'Villa',
  'Terrace Suite',
  'Loft',
  'Sanctuary',
];

function isValidCategory(value: unknown): value is RoomCategory {
  return typeof value === 'string' && VALID_CATEGORIES.includes(value as RoomCategory);
}

router.get('/', async (req: Request, res: Response) => {
  try {
    const checkInParam = typeof req.query.checkIn === 'string' ? req.query.checkIn.trim() : '';
    const checkOutParam = typeof req.query.checkOut === 'string' ? req.query.checkOut.trim() : '';
    const guestsParam = req.query.guests ? parsePositiveInt(req.query.guests, 1, 12) : null;
    const categoryParam =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';

    let checkInDate: Date | null = null;
    let checkOutDate: Date | null = null;
    let nights = 0;

    if (checkInParam || checkOutParam) {
      if (!checkInParam || !checkOutParam) {
        res.status(400).json({ error: 'Please select both check-in and check-out dates.' });
        return;
      }
      checkInDate = parseIsoDateOnly(checkInParam);
      checkOutDate = parseIsoDateOnly(checkOutParam);
      if (!checkInDate || !checkOutDate) {
        res.status(400).json({ error: 'Dates must use YYYY-MM-DD format.' });
        return;
      }
      if (checkInDate < todayUtcDateOnly()) {
        res.status(400).json({ error: 'Check-in date cannot be in the past.' });
        return;
      }
      nights = computeNights(checkInDate, checkOutDate);
      if (nights < 1 || nights > 60) {
        res.status(400).json({ error: 'Stay length must be between 1 and 60 nights.' });
        return;
      }
    }

    const rooms = await dbRepo.listRooms();
    const filteredRooms = rooms.filter((room) => {
      if (categoryParam && categoryParam !== 'All' && room.category !== categoryParam) {
        return false;
      }
      if (guestsParam && room.maxGuests < guestsParam) {
        return false;
      }
      return true;
    });

    const enriched = await Promise.all(
      filteredRooms.map(async (room) => {
        let bookedUnits = 0;
        if (checkInDate && checkOutDate) {
          bookedUnits = await dbRepo.countOverlappingActiveBookings(
            room.id,
            checkInDate,
            checkOutDate
          );
        }
        const availableUnits = Math.max(0, room.totalUnits - bookedUnits);
        const bookableForDates = room.isAvailable && availableUnits > 0;
        return {
          ...room,
          bookedUnits,
          availableUnits,
          bookableForDates,
          estimatedTotal: nights > 0 ? nights * room.pricePerNight : null,
          nights: nights > 0 ? nights : null,
        };
      })
    );

    res.json({
      rooms: enriched,
      search: {
        checkIn: checkInParam || null,
        checkOut: checkOutParam || null,
        nights: nights || null,
        guests: guestsParam || null,
        category: categoryParam || 'All',
      },
    });
  } catch (error) {
    console.error('List rooms error:', error);
    res.status(500).json({ error: 'Unable to load suite availability.' });
  }
});

router.post('/', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    if (!isPlainString(body.name, 3, 140)) {
      res.status(400).json({ error: 'Suite name must be 3 to 140 characters.' });
      return;
    }
    if (!isValidCategory(body.category)) {
      res.status(400).json({ error: 'Invalid suite category.' });
      return;
    }
    if (!isPlainString(body.description, 10, 1500)) {
      res.status(400).json({ error: 'Description must be 10 to 1500 characters.' });
      return;
    }
    const pricePerNight = parsePositiveInt(body.pricePerNight, 50, 50000);
    const maxGuests = parsePositiveInt(body.maxGuests, 1, 12);
    const sizeSqm = parsePositiveInt(body.sizeSqm ?? 90, 20, 2000);
    const totalUnits = parsePositiveInt(body.totalUnits ?? 1, 1, 50);

    if (!pricePerNight || !maxGuests || !sizeSqm || !totalUnits) {
      res.status(400).json({ error: 'Invalid numeric room specifications.' });
      return;
    }

    const bedType = isPlainString(body.bedType, 2, 100) ? body.bedType.trim() : 'King Bed';
    const view = isPlainString(body.view, 2, 100) ? body.view.trim() : 'Coastal Horizon';
    const tagline = isPlainString(body.tagline, 0, 220) ? body.tagline.trim() : '';
    const imageUrl = isSafeAssetOrHttpsUrl(body.imageUrl)
      ? body.imageUrl.trim()
      : '/src/assets/images/suite_azure_terrace_1796732085326.jpg';

    const amenities = Array.isArray(body.amenities)
      ? body.amenities
          .filter((a: unknown): a is string => isPlainString(a, 2, 80))
          .slice(0, 12)
          .map((a: string) => a.trim())
      : [];

    const created = await dbRepo.createRoom({
      slug: `${slugify(body.name)}-${Date.now().toString(36)}`,
      name: body.name.trim(),
      category: body.category,
      tagline,
      description: body.description.trim(),
      pricePerNight,
      maxGuests,
      sizeSqm,
      bedType,
      view,
      totalUnits,
      isAvailable: typeof body.isAvailable === 'boolean' ? body.isAvailable : true,
      amenities,
      imageUrl,
    });

    res.status(201).json({ room: created });
  } catch (error) {
    console.error('Create room error:', error);
    res.status(500).json({ error: 'Unable to create suite.' });
  }
});

router.patch('/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = req.params.id;
    const body = req.body ?? {};
    const patch: Record<string, unknown> = {};

    if (body.name !== undefined) {
      if (!isPlainString(body.name, 3, 140)) {
        res.status(400).json({ error: 'Suite name must be 3 to 140 characters.' });
        return;
      }
      patch.name = body.name.trim();
    }
    if (body.category !== undefined) {
      if (!isValidCategory(body.category)) {
        res.status(400).json({ error: 'Invalid suite category.' });
        return;
      }
      patch.category = body.category;
    }
    if (body.tagline !== undefined) {
      if (!isPlainString(body.tagline, 0, 220)) {
        res.status(400).json({ error: 'Tagline must be at most 220 characters.' });
        return;
      }
      patch.tagline = body.tagline.trim();
    }
    if (body.description !== undefined) {
      if (!isPlainString(body.description, 10, 1500)) {
        res.status(400).json({ error: 'Description must be 10 to 1500 characters.' });
        return;
      }
      patch.description = body.description.trim();
    }
    if (body.pricePerNight !== undefined) {
      const price = parsePositiveInt(body.pricePerNight, 50, 50000);
      if (!price) {
        res.status(400).json({ error: 'Nightly rate must be between $50 and $50,000.' });
        return;
      }
      patch.pricePerNight = price;
    }
    if (body.maxGuests !== undefined) {
      const guests = parsePositiveInt(body.maxGuests, 1, 12);
      if (!guests) {
        res.status(400).json({ error: 'Max guests must be between 1 and 12.' });
        return;
      }
      patch.maxGuests = guests;
    }
    if (body.totalUnits !== undefined) {
      const units = parsePositiveInt(body.totalUnits, 1, 50);
      if (!units) {
        res.status(400).json({ error: 'Total units must be between 1 and 50.' });
        return;
      }
      patch.totalUnits = units;
    }
    if (body.isAvailable !== undefined) {
      if (typeof body.isAvailable !== 'boolean') {
        res.status(400).json({ error: 'Availability flag must be boolean.' });
        return;
      }
      patch.isAvailable = body.isAvailable;
    }
    if (body.amenities !== undefined) {
      if (!Array.isArray(body.amenities)) {
        res.status(400).json({ error: 'Amenities must be a list.' });
        return;
      }
      patch.amenities = body.amenities
        .filter((a: unknown): a is string => isPlainString(a, 2, 80))
        .slice(0, 12)
        .map((a: string) => a.trim());
    }
    if (body.imageUrl !== undefined) {
      if (!isSafeAssetOrHttpsUrl(body.imageUrl)) {
        res.status(400).json({ error: 'Invalid image URL.' });
        return;
      }
      patch.imageUrl = body.imageUrl.trim();
    }

    const updated = await dbRepo.updateRoom(id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Suite not found.' });
      return;
    }

    res.json({ room: updated });
  } catch (error) {
    console.error('Update room error:', error);
    res.status(500).json({ error: 'Unable to update suite.' });
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = req.params.id;
    const hasActive = await dbRepo.hasActiveBookingsForRoom(id);
    if (hasActive) {
      res.status(409).json({
        error: 'Cannot remove a suite that has confirmed or checked-in reservations. Mark it unavailable instead.',
      });
      return;
    }

    const deleted = await dbRepo.deleteRoom(id);
    if (!deleted) {
      res.status(404).json({ error: 'Suite not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete room error:', error);
    res.status(500).json({ error: 'Unable to delete suite.' });
  }
});

export default router;
