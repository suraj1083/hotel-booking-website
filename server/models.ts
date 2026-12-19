import mongoose, { Schema, type Document } from 'mongoose';

export type UserRole = 'customer' | 'admin';
export type RoomCategory = 'Penthouse' | 'Villa' | 'Terrace Suite' | 'Loft' | 'Sanctuary';
export type BookingStatus =
  | 'Pending Payment'
  | 'Confirmed'
  | 'Checked In'
  | 'Completed'
  | 'Cancelled';
export type PaymentStatus = 'unpaid' | 'paid' | 'failed' | 'refunded';
export type PaymentMethod = 'demo_upi';

export interface IUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: string | null;
  createdAt: string;
}

export interface IRoom {
  id: string;
  slug: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface IBooking {
  id: string;
  bookingId: string;
  userId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  roomId: string;
  roomName: string;
  roomCategory: string;
  roomImageUrl: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestsCount: number;
  pricePerNight: number;
  totalPrice: number;
  specialRequests: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  isDemoPayment: boolean;
  demoTransactionId?: string;
  amountPaid: number;
  currency: string;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface UserDoc extends Document {
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: Date | null;
  createdAt: Date;
}

interface RoomDoc extends Document {
  slug: string;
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
  createdAt: Date;
  updatedAt: Date;
}

interface BookingDoc extends Document {
  bookingId: string;
  userId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  roomId: string;
  roomName: string;
  roomCategory: string;
  roomImageUrl: string;
  checkIn: Date;
  checkOut: Date;
  nights: number;
  guestsCount: number;
  pricePerNight: number;
  totalPrice: number;
  specialRequests: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  isDemoPayment: boolean;
  demoTransactionId?: string;
  amountPaid: number;
  currency: string;
  paidAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface SystemConfigDoc extends Document {
  key: string;
  value: string;
}

const UserSchema = new Schema<UserDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 180 },
    phone: { type: String, default: '', trim: true, maxlength: 40 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    resetTokenHash: { type: String, default: null, index: true },
    resetTokenExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const RoomSchema = new Schema<RoomDoc>(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    category: {
      type: String,
      enum: ['Penthouse', 'Villa', 'Terrace Suite', 'Loft', 'Sanctuary'],
      required: true,
    },
    tagline: { type: String, default: '', trim: true, maxlength: 220 },
    description: { type: String, required: true, trim: true, maxlength: 1500 },
    pricePerNight: { type: Number, required: true, min: 1 },
    maxGuests: { type: Number, required: true, min: 1, max: 12 },
    sizeSqm: { type: Number, required: true, min: 15 },
    bedType: { type: String, required: true, trim: true },
    view: { type: String, required: true, trim: true },
    totalUnits: { type: Number, required: true, min: 1, max: 50 },
    isAvailable: { type: Boolean, default: true },
    amenities: { type: [String], default: [] },
    imageUrl: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

const BookingSchema = new Schema<BookingDoc>(
  {
    bookingId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    guestName: { type: String, required: true, trim: true },
    guestEmail: { type: String, required: true, lowercase: true, trim: true },
    guestPhone: { type: String, default: '', trim: true },
    roomId: { type: String, required: true, index: true },
    roomName: { type: String, required: true },
    roomCategory: { type: String, required: true },
    roomImageUrl: { type: String, required: true },
    checkIn: { type: Date, required: true, index: true },
    checkOut: { type: Date, required: true, index: true },
    nights: { type: Number, required: true, min: 1 },
    guestsCount: { type: Number, required: true, min: 1 },
    pricePerNight: { type: Number, required: true, min: 1 },
    totalPrice: { type: Number, required: true, min: 1 },
    specialRequests: { type: String, default: '', maxlength: 600 },
    status: {
      type: String,
      enum: ['Pending Payment', 'Confirmed', 'Checked In', 'Completed', 'Cancelled'],
      default: 'Pending Payment',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid', 'failed', 'refunded'],
      default: 'unpaid',
    },
    paymentMethod: {
      type: String,
      enum: ['demo_upi'],
      default: 'demo_upi',
      index: true,
    },
    isDemoPayment: { type: Boolean, default: true, index: true },
    demoTransactionId: { type: String, default: '' },
    amountPaid: { type: Number, default: 0 },
    currency: { type: String, default: 'inr' },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

BookingSchema.index({ roomId: 1, status: 1, checkIn: 1, checkOut: 1 });
BookingSchema.index({ userId: 1, createdAt: -1 });

const SystemConfigSchema = new Schema<SystemConfigDoc>(
  {
    key: { type: String, required: true, unique: true },
    value: { type: String, required: true },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model<UserDoc>('User', UserSchema);
export const RoomModel = mongoose.models.Room || mongoose.model<RoomDoc>('Room', RoomSchema);
export const BookingModel = mongoose.models.Booking || mongoose.model<BookingDoc>('Booking', BookingSchema);
export const SystemConfigModel =
  mongoose.models.SystemConfig || mongoose.model<SystemConfigDoc>('SystemConfig', SystemConfigSchema);
