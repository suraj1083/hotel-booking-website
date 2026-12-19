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

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
}

export interface Room {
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
  bookedUnits?: number;
  availableUnits?: number;
  bookableForDates?: boolean;
  estimatedTotal?: number | null;
  nights?: number | null;
}

export interface Booking {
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

export interface SearchCriteria {
  checkIn: string;
  checkOut: string;
  guests: number;
  category: string;
}

export interface HealthStatus {
  ok: boolean;
  storageMode: 'mongodb-atlas' | 'memory-preview';
  mongoConfigured: boolean;
  paymentMode: 'demo-upi-only';
  currency: 'INR';
  smtpConfigured: boolean;
  smtpVerified: boolean;
  warnings: string[];
}

export interface AdminAuthStatus {
  envManaged: boolean;
  requiresSetup: boolean;
}

export type AppView = 'storefront' | 'customer' | 'admin';
