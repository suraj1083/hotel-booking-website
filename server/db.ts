import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { serverConfig } from './config.ts';
import {
  BookingModel,
  RoomModel,
  SystemConfigModel,
  UserModel,
  type BookingStatus,
  type IBooking,
  type IRoom,
  type IUser,
  type RoomCategory,
  type UserRole,
} from './models.ts';
import { datesOverlap, formatDateOnly } from './validation.ts';

const INITIAL_ROOMS: Array<Omit<IRoom, 'id' | 'createdAt' | 'updatedAt'>> = [
  {
    slug: 'amalfi-presidential-penthouse',
    name: 'Amalfi Presidential Penthouse',
    category: 'Penthouse',
    tagline: 'Corner oceanfront salon with private limestone loggia and butler pantry',
    description:
      'Spanning the highest limestone wing of Aurelia Cliffside, this expansive residence pairs honed travertine floors and fluted walnut millwork with unobstructed horizons across the Mediterranean.',
    pricePerNight: 48500,
    maxGuests: 4,
    sizeSqm: 185,
    bedType: 'Master King & Private Twin Salon',
    view: 'Panoramic Horizon Sea',
    totalUnits: 2,
    isAvailable: true,
    amenities: [
      'Private sea-facing terrace',
      '24-hour dedicated butler',
      'Honed travertine fireplace',
      'Private wine & espresso bar',
      'Complimentary chauffeur transfer',
    ],
    imageUrl: '/src/assets/images/suite_presidential_penthouse_1796732083969.jpg',
  },
  {
    slug: 'olive-courtyard-garden-villa',
    name: 'Olive Courtyard Garden Villa',
    category: 'Villa',
    tagline: 'Secluded Mediterranean courtyard sanctuary with sculptural stone soaking tub',
    description:
      'Set behind ancient dry-stone garden walls and silver olive groves, the Garden Villa opens directly to a fragrant private patio, combining dark timber ceilings with hand-carved limestone bath architecture.',
    pricePerNight: 36500,
    maxGuests: 3,
    sizeSqm: 130,
    bedType: 'California King',
    view: 'Private Olive Courtyard',
    totalUnits: 3,
    isAvailable: true,
    amenities: [
      'Walled private olive garden',
      'Carved limestone soaking tub',
      'Organic Belgian linen bedding',
      'Outdoor shaded dining loggia',
      'In-villa spa ritual setup',
    ],
    imageUrl: '/src/assets/images/suite_garden_villa_1796732085108.jpg',
  },
  {
    slug: 'azure-horizon-terrace-suite',
    name: 'Azure Horizon Terrace Suite',
    category: 'Terrace Suite',
    tagline: 'Sunlit cliffside bedroom opening onto a glass-balustrade sunset balcony',
    description:
      'Designed around coastal morning light, the Azure Horizon Terrace Suite features warm brushed bronze lighting, tailored oak furnishings, and a private sea-view deck poised directly above the cove.',
    pricePerNight: 24500,
    maxGuests: 2,
    sizeSqm: 82,
    bedType: 'King Bed',
    view: 'Westward Sea Sunset',
    totalUnits: 5,
    isAvailable: true,
    amenities: [
      'Private seafront stone terrace',
      'Dual rain & steam shower',
      'Curated coastal breakfast daily',
      'Bespoke acoustic soundproofing',
      'Private beach club access',
    ],
    imageUrl: '/src/assets/images/suite_azure_terrace_1796732085326.jpg',
  },
  {
    slug: 'atelier-duplex-loft',
    name: 'Atelier Duplex Loft',
    category: 'Loft',
    tagline: 'Double-height architectural suite with mezzanine bedroom and curated library',
    description:
      'Created for extended coastal retreats, the Atelier Duplex Loft frames double-height steel casement light alongside bespoke smoked oak cabinetry, a travertine salon, and an elevated mezzanine sleeping gallery.',
    pricePerNight: 28500,
    maxGuests: 2,
    sizeSqm: 110,
    bedType: 'King Mezzanine',
    view: 'Limestone Courtyard & Harbour',
    totalUnits: 4,
    isAvailable: true,
    amenities: [
      'Double-height living salon',
      'Private art & architecture library',
      'Custom espresso & tea atelier',
      'Writing desk overlooking courtyard',
      'Evening turndown aromatherapy',
    ],
    imageUrl: '/src/assets/images/suite_atelier_loft_1796732085789.jpg',
  },
  {
    slug: 'thermal-colonnade-sanctuary',
    name: 'Thermal Colonnade Sanctuary',
    category: 'Sanctuary',
    tagline: 'Direct private passage to the subterranean limestone thermal baths',
    description:
      'Positioned beside the vaulted stone colonnade of our thermal wellness level, this restorative sanctuary offers quiet mineral-water tranquility, heated slate floors, and personalized hydrotherapy access.',
    pricePerNight: 32000,
    maxGuests: 2,
    sizeSqm: 98,
    bedType: 'King Bed',
    view: 'Vaulted Thermal Courtyard',
    totalUnits: 3,
    isAvailable: true,
    amenities: [
      'Private after-hours thermal pool access',
      'Daily 60-minute holistic treatment',
      'Heated slate bath floors',
      'Herbal apothecary minibar',
      'Sleep-enhancing linen program',
    ],
    imageUrl: '/src/assets/images/hotel_spa_dining_1796732086891.jpg',
  },
  {
    slug: 'cliffside-infinity-pavilion',
    name: 'Cliffside Infinity Pavilion',
    category: 'Villa',
    tagline: 'Two-bedroom architectural estate along the reflecting infinity pool promenade',
    description:
      'Our signature coastal estate occupies the western promontory beside the infinity water mirror, offering two distinct king pavilions, private dining terrace, and uninterrupted twilight vistas.',
    pricePerNight: 55000,
    maxGuests: 4,
    sizeSqm: 210,
    bedType: 'Two King Pavilions',
    view: 'Infinity Pool & Open Sea',
    totalUnits: 2,
    isAvailable: true,
    amenities: [
      'Direct infinity pool promenade',
      'Two private en-suite bedrooms',
      'Private sunset sommelier tasting',
      'Dedicated coastal boat charter credit',
      'Round-trip private helipad or car transfer',
    ],
    imageUrl: '/src/assets/images/hero_grand_hotel_1796732083074.jpg',
  },
];

// In-memory fallback store used ONLY when MONGODB_URI is not yet configured in environment secrets
const memoryStore = {
  users: [] as IUser[],
  rooms: [] as IRoom[],
  bookings: [] as IBooking[],
  configs: new Map<string, string>(),
};

let mongoConnected = false;

function mapUserDoc(doc: any): IUser {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    phone: doc.phone || '',
    passwordHash: doc.passwordHash,
    role: doc.role,
    resetTokenHash: doc.resetTokenHash ?? null,
    resetTokenExpiresAt: doc.resetTokenExpiresAt
      ? new Date(doc.resetTokenExpiresAt).toISOString()
      : null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
  };
}

function mapRoomDoc(doc: any): IRoom {
  return {
    id: String(doc._id),
    slug: doc.slug,
    name: doc.name,
    category: doc.category,
    tagline: doc.tagline || '',
    description: doc.description,
    pricePerNight: doc.pricePerNight,
    maxGuests: doc.maxGuests,
    sizeSqm: doc.sizeSqm,
    bedType: doc.bedType,
    view: doc.view,
    totalUnits: doc.totalUnits,
    isAvailable: doc.isAvailable,
    amenities: Array.isArray(doc.amenities) ? doc.amenities : [],
    imageUrl: doc.imageUrl,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function mapBookingDoc(doc: any): IBooking {
  return {
    id: String(doc._id),
    bookingId: doc.bookingId,
    userId: String(doc.userId),
    guestName: doc.guestName,
    guestEmail: doc.guestEmail,
    guestPhone: doc.guestPhone || '',
    roomId: String(doc.roomId),
    roomName: doc.roomName,
    roomCategory: doc.roomCategory,
    roomImageUrl: doc.roomImageUrl,
    checkIn: formatDateOnly(doc.checkIn),
    checkOut: formatDateOnly(doc.checkOut),
    nights: doc.nights,
    guestsCount: doc.guestsCount,
    pricePerNight: doc.pricePerNight,
    totalPrice: doc.totalPrice,
    specialRequests: doc.specialRequests || '',
    status: doc.status,
    paymentStatus: doc.paymentStatus || 'unpaid',
    paymentMethod: 'demo_upi',
    isDemoPayment: true,
    demoTransactionId: doc.demoTransactionId || '',
    amountPaid: typeof doc.amountPaid === 'number' ? doc.amountPaid : 0,
    currency: 'inr',
    paidAt: doc.paidAt ? new Date(doc.paidAt).toISOString() : null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };
}

export async function initDatabase(): Promise<void> {
  if (serverConfig.mongoUri) {
    const validScheme =
      serverConfig.mongoUri.startsWith('mongodb://') ||
      serverConfig.mongoUri.startsWith('mongodb+srv://');

    if (!validScheme) {
      console.error(
        'Invalid MONGODB_URI format. Must start with mongodb:// or mongodb+srv://. Running with preview memory store.'
      );
    } else {
      try {
        mongoose.connection.on('disconnected', () => {
          mongoConnected = false;
          console.warn('MongoDB Atlas connection disconnected.');
        });
        mongoose.connection.on('reconnected', () => {
          mongoConnected = true;
          console.log('MongoDB Atlas connection restored.');
        });
        mongoose.connection.on('error', (err) => {
          console.error('MongoDB Atlas connection error:', err);
        });

        await mongoose.connect(serverConfig.mongoUri, {
          serverSelectionTimeoutMS: 8000,
        });
        mongoConnected = true;
        console.log('Connected to MongoDB Atlas via Mongoose.');

        const existingCount = await RoomModel.countDocuments();
        if (existingCount === 0) {
          await RoomModel.insertMany(INITIAL_ROOMS);
          console.log(`Seeded ${INITIAL_ROOMS.length} luxury suites into MongoDB Atlas.`);
        }
        return;
      } catch (error) {
        mongoConnected = false;
        console.error(
          'MongoDB Atlas connection failed; falling back to volatile preview store:',
          error
        );
      }
    }
  } else {
    console.warn(
      'MONGODB_URI is not set. Running with volatile server memory store until MONGODB_URI is configured.'
    );
  }

  if (memoryStore.rooms.length === 0) {
    const now = new Date().toISOString();
    memoryStore.rooms = INITIAL_ROOMS.map((room, index) => ({
      ...room,
      id: `room_${index + 1}_${crypto.randomBytes(4).toString('hex')}`,
      createdAt: now,
      updatedAt: now,
    }));
  }
}

export function isMongoConnected(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export const dbRepo = {
  // Users
  async findUserByEmail(email: string): Promise<IUser | null> {
    const normalized = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return doc ? mapUserDoc(doc) : null;
    }
    return memoryStore.users.find((u) => u.email === normalized) || null;
  },

  async findUserById(id: string): Promise<IUser | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await UserModel.findById(id).lean();
      return doc ? mapUserDoc(doc) : null;
    }
    return memoryStore.users.find((u) => u.id === id) || null;
  },

  async createUser(input: {
    name: string;
    email: string;
    phone: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<IUser> {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await UserModel.create({
        name: input.name.trim(),
        email: normalizedEmail,
        phone: input.phone.trim(),
        passwordHash: input.passwordHash,
        role: input.role,
      });
      return mapUserDoc(doc.toObject());
    }
    const user: IUser = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      name: input.name.trim(),
      email: normalizedEmail,
      phone: input.phone.trim(),
      passwordHash: input.passwordHash,
      role: input.role,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
      createdAt: new Date().toISOString(),
    };
    memoryStore.users.push(user);
    return user;
  },

  async setUserResetToken(
    email: string,
    tokenHash: string,
    expiresAt: Date
  ): Promise<IUser | null> {
    const normalized = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await UserModel.findOneAndUpdate(
        { email: normalized },
        { $set: { resetTokenHash: tokenHash, resetTokenExpiresAt: expiresAt } },
        { new: true }
      ).lean();
      return doc ? mapUserDoc(doc) : null;
    }
    const idx = memoryStore.users.findIndex((u) => u.email === normalized);
    if (idx === -1) return null;
    memoryStore.users[idx] = {
      ...memoryStore.users[idx],
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: expiresAt.toISOString(),
    };
    return memoryStore.users[idx];
  },

  async findUserByResetTokenHash(tokenHash: string): Promise<IUser | null> {
    const now = new Date();
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { $gt: now },
      }).lean();
      return doc ? mapUserDoc(doc) : null;
    }
    const user = memoryStore.users.find(
      (u) =>
        u.resetTokenHash === tokenHash &&
        u.resetTokenExpiresAt &&
        new Date(u.resetTokenExpiresAt) > now
    );
    return user || null;
  },

  async updateUserPasswordAndClearReset(
    userId: string,
    passwordHash: string
  ): Promise<IUser | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(userId)) return null;
      const doc = await UserModel.findByIdAndUpdate(
        userId,
        {
          $set: {
            passwordHash,
            resetTokenHash: null,
            resetTokenExpiresAt: null,
          },
        },
        { new: true }
      ).lean();
      return doc ? mapUserDoc(doc) : null;
    }
    const idx = memoryStore.users.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    memoryStore.users[idx] = {
      ...memoryStore.users[idx],
      passwordHash,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
    };
    return memoryStore.users[idx];
  },

  async findAdminUser(): Promise<IUser | null> {
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({ role: 'admin' }).lean();
      return doc ? mapUserDoc(doc) : null;
    }
    return memoryStore.users.find((u) => u.role === 'admin') || null;
  },

  // System Config
  async getConfig(key: string): Promise<string | null> {
    if (isMongoConnected()) {
      const doc = await SystemConfigModel.findOne({ key }).lean();
      return doc ? String((doc as any).value) : null;
    }
    return memoryStore.configs.get(key) ?? null;
  },

  async setConfigIfAbsent(key: string, value: string): Promise<boolean> {
    if (isMongoConnected()) {
      const existing = await SystemConfigModel.findOne({ key }).lean();
      if (existing) return false;
      try {
        await SystemConfigModel.create({ key, value });
        return true;
      } catch {
        return false;
      }
    }
    if (memoryStore.configs.has(key)) return false;
    memoryStore.configs.set(key, value);
    return true;
  },

  // Rooms
  async listRooms(): Promise<IRoom[]> {
    if (isMongoConnected()) {
      const docs = await RoomModel.find({}).sort({ pricePerNight: 1 }).lean();
      return docs.map(mapRoomDoc);
    }
    return [...memoryStore.rooms].sort((a, b) => a.pricePerNight - b.pricePerNight);
  },

  async findRoomById(id: string): Promise<IRoom | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await RoomModel.findById(id).lean();
      return doc ? mapRoomDoc(doc) : null;
    }
    return memoryStore.rooms.find((r) => r.id === id) || null;
  },

  async createRoom(input: Omit<IRoom, 'id' | 'createdAt' | 'updatedAt'>): Promise<IRoom> {
    if (isMongoConnected()) {
      const doc = await RoomModel.create(input);
      return mapRoomDoc(doc.toObject());
    }
    const now = new Date().toISOString();
    const room: IRoom = {
      ...input,
      id: `room_${crypto.randomBytes(6).toString('hex')}`,
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.rooms.push(room);
    return room;
  },

  async updateRoom(
    id: string,
    patch: Partial<{
      name: string;
      category: RoomCategory;
      tagline: string;
      description: string;
      pricePerNight: number;
      maxGuests: number;
      sizeSqm: number;
      bedType: string;
      view: string;
      totalUnits: number;
      isAvailable: boolean;
      amenities: string[];
      imageUrl: string;
    }>
  ): Promise<IRoom | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await RoomModel.findByIdAndUpdate(
        id,
        { $set: patch },
        { new: true, runValidators: true }
      ).lean();
      return doc ? mapRoomDoc(doc) : null;
    }
    const idx = memoryStore.rooms.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    memoryStore.rooms[idx] = {
      ...memoryStore.rooms[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    return memoryStore.rooms[idx];
  },

  async deleteRoom(id: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await RoomModel.findByIdAndDelete(id);
      return Boolean(res);
    }
    const before = memoryStore.rooms.length;
    memoryStore.rooms = memoryStore.rooms.filter((r) => r.id !== id);
    return memoryStore.rooms.length < before;
  },

  // Bookings
  async countOverlappingActiveBookings(
    roomId: string,
    checkIn: Date,
    checkOut: Date,
    excludeBookingId?: string
  ): Promise<number> {
    const holdCutoff = new Date(Date.now() - 15 * 60 * 1000);
    if (isMongoConnected()) {
      const query: Record<string, unknown> = {
        roomId,
        checkIn: { $lt: checkOut },
        checkOut: { $gt: checkIn },
        $or: [
          { status: { $in: ['Confirmed', 'Checked In'] } },
          { status: 'Pending Payment', createdAt: { $gte: holdCutoff } },
        ],
      };
      if (excludeBookingId) {
        query.bookingId = { $ne: excludeBookingId };
      }
      return BookingModel.countDocuments(query);
    }
    return memoryStore.bookings.filter((b) => {
      if (b.roomId !== roomId) return false;
      if (excludeBookingId && b.bookingId === excludeBookingId) return false;
      const isConfirmedHold = b.status === 'Confirmed' || b.status === 'Checked In';
      const isFreshPendingHold =
        b.status === 'Pending Payment' && new Date(b.createdAt) >= holdCutoff;
      if (!isConfirmedHold && !isFreshPendingHold) return false;
      return datesOverlap(b.checkIn, b.checkOut, checkIn, checkOut);
    }).length;
  },

  async hasActiveBookingsForRoom(roomId: string): Promise<boolean> {
    if (isMongoConnected()) {
      const count = await BookingModel.countDocuments({
        roomId,
        status: { $in: ['Confirmed', 'Checked In'] },
      });
      return count > 0;
    }
    return memoryStore.bookings.some(
      (b) => b.roomId === roomId && (b.status === 'Confirmed' || b.status === 'Checked In')
    );
  },

  async createBooking(
    input: Omit<IBooking, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<IBooking> {
    if (isMongoConnected()) {
      const doc = await BookingModel.create({
        ...input,
        checkIn: new Date(`${input.checkIn}T00:00:00.000Z`),
        checkOut: new Date(`${input.checkOut}T00:00:00.000Z`),
        paidAt: input.paidAt ? new Date(input.paidAt) : null,
      });
      return mapBookingDoc(doc.toObject());
    }
    const now = new Date().toISOString();
    const booking: IBooking = {
      ...input,
      id: `bk_${crypto.randomBytes(6).toString('hex')}`,
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.bookings.push(booking);
    return booking;
  },

  async listBookingsByUser(userId: string): Promise<IBooking[]> {
    if (isMongoConnected()) {
      const docs = await BookingModel.find({ userId }).sort({ createdAt: -1 }).lean();
      return docs.map(mapBookingDoc);
    }
    return memoryStore.bookings
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async listAllBookings(): Promise<IBooking[]> {
    if (isMongoConnected()) {
      const docs = await BookingModel.find({}).sort({ createdAt: -1 }).lean();
      return docs.map(mapBookingDoc);
    }
    return [...memoryStore.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findBookingByBookingId(bookingId: string): Promise<IBooking | null> {
    if (isMongoConnected()) {
      const doc = await BookingModel.findOne({ bookingId }).lean();
      return doc ? mapBookingDoc(doc) : null;
    }
    return memoryStore.bookings.find((b) => b.bookingId === bookingId) || null;
  },

  async updateBookingDemoOutcome(
    bookingId: string,
    outcome: 'success' | 'failed',
    demoTransactionId: string
  ): Promise<IBooking | null> {
    if (isMongoConnected()) {
      const existing = await this.findBookingByBookingId(bookingId);
      if (!existing || existing.status !== 'Pending Payment' || existing.paymentStatus === 'paid') {
        return null;
      }

      const updateFields =
        outcome === 'success'
          ? {
              status: 'Confirmed' as BookingStatus,
              paymentStatus: 'paid',
              paymentMethod: 'demo_upi',
              isDemoPayment: true,
              demoTransactionId,
              amountPaid: existing.totalPrice,
              currency: 'inr',
              paidAt: new Date(),
            }
          : {
              paymentStatus: 'failed',
              paymentMethod: 'demo_upi',
              isDemoPayment: true,
              demoTransactionId,
              amountPaid: 0,
              currency: 'inr',
              paidAt: null,
            };

      const doc = await BookingModel.findOneAndUpdate(
        {
          bookingId,
          status: 'Pending Payment',
          paymentStatus: { $ne: 'paid' },
        },
        { $set: updateFields },
        { new: true }
      ).lean();
      return doc ? mapBookingDoc(doc) : null;
    }

    const idx = memoryStore.bookings.findIndex((b) => b.bookingId === bookingId);
    if (idx === -1) return null;
    const existing = memoryStore.bookings[idx];
    if (existing.status !== 'Pending Payment' || existing.paymentStatus === 'paid') {
      return null;
    }

    memoryStore.bookings[idx] = {
      ...existing,
      status: outcome === 'success' ? 'Confirmed' : 'Pending Payment',
      paymentStatus: outcome === 'success' ? 'paid' : 'failed',
      paymentMethod: 'demo_upi',
      isDemoPayment: true,
      demoTransactionId,
      amountPaid: outcome === 'success' ? existing.totalPrice : 0,
      currency: 'inr',
      paidAt: outcome === 'success' ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    };
    return memoryStore.bookings[idx];
  },

  async updateBookingStatus(bookingId: string, status: BookingStatus): Promise<IBooking | null> {
    if (isMongoConnected()) {
      const doc = await BookingModel.findOneAndUpdate(
        { bookingId },
        { $set: { status } },
        { new: true }
      ).lean();
      return doc ? mapBookingDoc(doc) : null;
    }
    const idx = memoryStore.bookings.findIndex((b) => b.bookingId === bookingId);
    if (idx === -1) return null;
    memoryStore.bookings[idx] = {
      ...memoryStore.bookings[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    return memoryStore.bookings[idx];
  },
};
