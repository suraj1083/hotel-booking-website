import type {
  AdminAuthStatus,
  Booking,
  BookingStatus,
  HealthStatus,
  Room,
  RoomCategory,
  User,
} from '../types/hotel';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  token?: string | null;
  body?: unknown;
}

async function requestJson<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const response = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

export const hotelApi = {
  getHealth: () => requestJson<HealthStatus>('/api/health'),

  // Customer Auth & Password Reset
  registerCustomer: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) =>
    requestJson<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: payload,
    }),

  loginCustomer: (payload: { email: string; password: string }) =>
    requestJson<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: payload,
    }),

  forgotPassword: (email: string) =>
    requestJson<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: { email },
    }),

  resetPassword: (payload: { token: string; password: string }) =>
    requestJson<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: payload,
    }),

  getMe: (token: string) =>
    requestJson<{ user: User }>('/api/auth/me', {
      token,
    }),

  // Admin Auth
  getAdminAuthStatus: () => requestJson<AdminAuthStatus>('/api/admin/auth-status'),

  bootstrapAdmin: (payload: { name: string; email: string; password: string }) =>
    requestJson<{ token: string; user: User }>('/api/admin/bootstrap', {
      method: 'POST',
      body: payload,
    }),

  loginAdmin: (payload: { email: string; password: string }) =>
    requestJson<{ token: string; user: User }>('/api/admin/login', {
      method: 'POST',
      body: payload,
    }),

  // Rooms & Availability Search
  searchRooms: (params: {
    checkIn?: string;
    checkOut?: string;
    guests?: number;
    category?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.checkIn) qs.set('checkIn', params.checkIn);
    if (params.checkOut) qs.set('checkOut', params.checkOut);
    if (params.guests) qs.set('guests', String(params.guests));
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    const queryString = qs.toString();
    return requestJson<{
      rooms: Room[];
      search: {
        checkIn: string | null;
        checkOut: string | null;
        nights: number | null;
        guests: number | null;
        category: string;
      };
    }>(`/api/rooms${queryString ? `?${queryString}` : ''}`);
  },

  createRoom: (
    token: string,
    payload: {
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
    }
  ) =>
    requestJson<{ room: Room }>('/api/rooms', {
      method: 'POST',
      token,
      body: payload,
    }),

  updateRoom: (
    token: string,
    id: string,
    payload: Partial<{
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
  ) =>
    requestJson<{ room: Room }>(`/api/rooms/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: payload,
    }),

  deleteRoom: (token: string, id: string) =>
    requestJson<{ deleted: boolean }>(`/api/rooms/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),

  // DEMO UPI QR Payments (No real payment gateway)
  getPaymentConfig: () =>
    requestJson<{ mode: 'demo_upi'; currency: 'INR'; demoUpiEnabled: boolean }>(
      '/api/bookings/payment-config'
    ),

  createDemoUpiIntent: (
    token: string,
    payload: {
      roomId: string;
      checkIn: string;
      checkOut: string;
      guestsCount: number;
      guestPhone?: string;
      specialRequests?: string;
    }
  ) =>
    requestJson<{ booking: Booking; demoQrPayload: string; isDemo: true }>(
      '/api/bookings/demo-upi-intent',
      {
        method: 'POST',
        token,
        body: payload,
      }
    ),

  resumeDemoUpiPayment: (token: string, bookingId: string) =>
    requestJson<{ booking: Booking; demoQrPayload: string; isDemo: true }>(
      `/api/bookings/${encodeURIComponent(bookingId)}/demo-upi-resume`,
      {
        method: 'POST',
        token,
      }
    ),

  simulateDemoUpiPayment: (
    token: string,
    bookingId: string,
    outcome: 'success' | 'failed'
  ) =>
    requestJson<{
      booking: Booking;
      simulated: true;
      outcome: 'success' | 'failed';
      notice: string;
    }>(`/api/bookings/${encodeURIComponent(bookingId)}/demo-upi-simulate`, {
      method: 'POST',
      token,
      body: { outcome },
    }),

  getMyBookings: (token: string) =>
    requestJson<{ bookings: Booking[] }>('/api/bookings/my', {
      token,
    }),

  cancelMyBooking: (token: string, bookingId: string) =>
    requestJson<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: 'PATCH',
      token,
    }),

  // Admin Bookings
  getAdminBookings: (token: string) =>
    requestJson<{
      bookings: Booking[];
      summary: {
        totalBookings: number;
        activeReservations: number;
        demoRevenue: number;
      };
    }>('/api/admin/bookings', {
      token,
    }),

  updateAdminBookingStatus: (token: string, bookingId: string, status: BookingStatus) =>
    requestJson<{ booking: Booking }>(
      `/api/admin/bookings/${encodeURIComponent(bookingId)}/status`,
      {
        method: 'PATCH',
        token,
        body: { status },
      }
    ),
};
