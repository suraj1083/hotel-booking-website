import {
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { hotelApi } from '../services/api';
import type {
  AdminAuthStatus,
  Booking,
  BookingStatus,
  HealthStatus,
  Room,
  RoomCategory,
  User,
} from '../types/hotel';
import { formatINR } from '../utils/currency';
import { LuxuryImage } from './LuxuryImage';

interface AdminDashboardProps {
  adminUser: User | null;
  adminToken: string | null;
  health: HealthStatus | null;
  onAdminAuthenticated: (token: string, user: User) => void;
  onAdminSignOut: () => void;
  onRoomsMutated: () => void;
}

const SUITE_IMAGES = [
  {
    label: 'Presidential Penthouse',
    url: '/src/assets/images/suite_presidential_penthouse_1796732083969.jpg',
  },
  {
    label: 'Garden Courtyard Villa',
    url: '/src/assets/images/suite_garden_villa_1796732085108.jpg',
  },
  {
    label: 'Azure Terrace Suite',
    url: '/src/assets/images/suite_azure_terrace_1796732085326.jpg',
  },
  {
    label: 'Atelier Duplex Loft',
    url: '/src/assets/images/suite_atelier_loft_1796732085789.jpg',
  },
  {
    label: 'Thermal Sanctuary',
    url: '/src/assets/images/hotel_spa_dining_1796732086891.jpg',
  },
  {
    label: 'Cliffside Pavilion',
    url: '/src/assets/images/hero_grand_hotel_1796732083074.jpg',
  },
];

const CATEGORIES: RoomCategory[] = [
  'Penthouse',
  'Villa',
  'Terrace Suite',
  'Loft',
  'Sanctuary',
];

const BOOKING_STATUSES: BookingStatus[] = [
  'Pending Payment',
  'Confirmed',
  'Checked In',
  'Completed',
  'Cancelled',
];

const STATUS_TEXT_COLOR: Record<BookingStatus, string> = {
  'Pending Payment': 'text-[#B45309]',
  Confirmed: 'text-[#15803D]',
  'Checked In': 'text-[#8E6D3B]',
  Completed: 'text-[#52555A]',
  Cancelled: 'text-[#B91C1C]',
};

export function AdminDashboard({
  adminUser,
  adminToken,
  health,
  onAdminAuthenticated,
  onAdminSignOut,
  onRoomsMutated,
}: AdminDashboardProps) {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Admin Workspace State
  const [activeTab, setActiveTab] = useState<'bookings' | 'rooms'>('bookings');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [summary, setSummary] = useState({
    totalBookings: 0,
    activeReservations: 0,
    demoRevenue: 0,
  });
  const [loadingData, setLoadingData] = useState(false);
  const [actionError, setActionError] = useState('');

  // Filters
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<'All' | BookingStatus>('All');

  // Room Form State
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [showRoomForm, setShowRoomForm] = useState(false);
  const [roomForm, setRoomForm] = useState({
    name: '',
    category: 'Terrace Suite' as RoomCategory,
    tagline: '',
    description: '',
    pricePerNight: 24500,
    maxGuests: 2,
    sizeSqm: 95,
    bedType: 'King Bed',
    view: 'Sea Horizon',
    totalUnits: 2,
    isAvailable: true,
    amenitiesText: 'Private sea terrace, Breakfast included, Butler service',
    imageUrl: SUITE_IMAGES[2].url,
  });
  const [savingRoom, setSavingRoom] = useState(false);

  useEffect(() => {
    if (!adminToken) {
      hotelApi
        .getAdminAuthStatus()
        .then(setAuthStatus)
        .catch(() => {
          setAuthStatus({ envManaged: false, requiresSetup: false });
        });
    }
  }, [adminToken]);

  const loadAdminData = useCallback(async () => {
    if (!adminToken) return;
    setLoadingData(true);
    setActionError('');
    try {
      const [bookingsRes, roomsRes] = await Promise.all([
        hotelApi.getAdminBookings(adminToken),
        hotelApi.searchRooms({}),
      ]);
      setBookings(bookingsRes.bookings);
      setSummary(bookingsRes.summary);
      setRooms(roomsRes.rooms);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to load hotel management records.');
    } finally {
      setLoadingData(false);
    }
  }, [adminToken]);

  useEffect(() => {
    if (adminToken && adminUser) {
      void loadAdminData();
    }
  }, [adminToken, adminUser, loadAdminData]);

  const handleAdminAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (authStatus?.requiresSetup) {
        const res = await hotelApi.bootstrapAdmin({
          name: authName,
          email: authEmail,
          password: authPassword,
        });
        onAdminAuthenticated(res.token, res.user);
      } else {
        const res = await hotelApi.loginAdmin({
          email: authEmail,
          password: authPassword,
        });
        onAdminAuthenticated(res.token, res.user);
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Administrator authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleStatusUpdate = async (bookingId: string, status: BookingStatus) => {
    if (!adminToken) return;
    setActionError('');
    try {
      const { booking } = await hotelApi.updateAdminBookingStatus(
        adminToken,
        bookingId,
        status
      );
      setBookings((prev) =>
        prev.map((b) => (b.bookingId === bookingId ? booking : b))
      );
      void loadAdminData();
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update booking status.');
    }
  };

  const handleToggleRoomAvailability = async (room: Room) => {
    if (!adminToken) return;
    setActionError('');
    try {
      const { room: updated } = await hotelApi.updateRoom(adminToken, room.id, {
        isAvailable: !room.isAvailable,
      });
      setRooms((prev) => prev.map((r) => (r.id === room.id ? updated : r)));
      onRoomsMutated();
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update suite availability.');
    }
  };

  const openCreateRoom = () => {
    setEditingRoom(null);
    setRoomForm({
      name: '',
      category: 'Terrace Suite',
      tagline: '',
      description: '',
      pricePerNight: 24500,
      maxGuests: 2,
      sizeSqm: 95,
      bedType: 'King Bed',
      view: 'Sea Horizon',
      totalUnits: 2,
      isAvailable: true,
      amenitiesText: 'Private sea terrace, Breakfast included, Butler service',
      imageUrl: SUITE_IMAGES[2].url,
    });
    setShowRoomForm(true);
  };

  const openEditRoom = (room: Room) => {
    setEditingRoom(room);
    setRoomForm({
      name: room.name,
      category: room.category,
      tagline: room.tagline,
      description: room.description,
      pricePerNight: room.pricePerNight,
      maxGuests: room.maxGuests,
      sizeSqm: room.sizeSqm,
      bedType: room.bedType,
      view: room.view,
      totalUnits: room.totalUnits,
      isAvailable: room.isAvailable,
      amenitiesText: room.amenities.join(', '),
      imageUrl: room.imageUrl,
    });
    setShowRoomForm(true);
  };

  const handleSaveRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingRoom(true);
    setActionError('');

    const amenities = roomForm.amenitiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (editingRoom) {
        await hotelApi.updateRoom(adminToken, editingRoom.id, {
          name: roomForm.name,
          category: roomForm.category,
          tagline: roomForm.tagline,
          description: roomForm.description,
          pricePerNight: Number(roomForm.pricePerNight),
          maxGuests: Number(roomForm.maxGuests),
          sizeSqm: Number(roomForm.sizeSqm),
          bedType: roomForm.bedType,
          view: roomForm.view,
          totalUnits: Number(roomForm.totalUnits),
          isAvailable: roomForm.isAvailable,
          amenities,
          imageUrl: roomForm.imageUrl,
        });
      } else {
        await hotelApi.createRoom(adminToken, {
          name: roomForm.name,
          category: roomForm.category,
          tagline: roomForm.tagline,
          description: roomForm.description,
          pricePerNight: Number(roomForm.pricePerNight),
          maxGuests: Number(roomForm.maxGuests),
          sizeSqm: Number(roomForm.sizeSqm),
          bedType: roomForm.bedType,
          view: roomForm.view,
          totalUnits: Number(roomForm.totalUnits),
          isAvailable: roomForm.isAvailable,
          amenities,
          imageUrl: roomForm.imageUrl,
        });
      }
      setShowRoomForm(false);
      await loadAdminData();
      onRoomsMutated();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to save suite configuration.');
    } finally {
      setSavingRoom(false);
    }
  };

  const handleDeleteRoom = async (room: Room) => {
    if (!adminToken) return;
    setActionError('');
    try {
      await hotelApi.deleteRoom(adminToken, room.id);
      setRooms((prev) => prev.filter((r) => r.id !== room.id));
      onRoomsMutated();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to delete suite.');
    }
  };

  if (!adminUser || !adminToken) {
    const isSetup = Boolean(authStatus?.requiresSetup);
    return (
      <section className="max-w-md mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-7 sm:p-9">
          <div className="flex items-center gap-2 text-xs font-medium text-[#8E6D3B] mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>Executive Concierge Portal</span>
          </div>
          <h1 className="font-serif text-3xl text-[#131517] mb-2">
            {isSetup ? 'Claim Administrator Access' : 'Administrator Sign In'}
          </h1>
          <p className="text-xs text-[#52555A] mb-6 leading-relaxed">
            {isSetup
              ? 'No administrator credential is configured yet. Claim the primary concierge administrator account for this property.'
              : 'Restricted to authorized Aurelia Cliffside management personnel.'}
          </p>

          {authError && (
            <div
              role="alert"
              className="mb-4 px-3.5 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleAdminAuthSubmit} className="space-y-4">
            {isSetup && (
              <div>
                <label htmlFor="admin-name" className="block text-xs font-medium text-[#52555A] mb-1">
                  Administrator Name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  minLength={2}
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Director of Guest Relations"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                />
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#52555A] mb-1">
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="concierge@aureliacliffside.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-[#52555A] mb-1">
                {isSetup ? 'Set Administrator Password' : 'Password / Passcode'}
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={isSetup ? 8 : 1}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder={isSetup ? 'Minimum 8 characters' : 'Enter password'}
                  className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#52555A] p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 px-5 bg-[#131517] text-[#F7F7F4] text-sm font-medium hover:bg-[#2A2D31] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {authLoading
                ? 'Verifying...'
                : isSetup
                  ? 'Initialize Administrator Account'
                  : 'Enter Management Console'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const filteredBookings = bookings.filter((b) => {
    if (bookingStatusFilter !== 'All' && b.status !== bookingStatusFilter) return false;
    if (bookingSearch.trim()) {
      const q = bookingSearch.trim().toLowerCase();
      return (
        b.bookingId.toLowerCase().includes(q) ||
        b.guestName.toLowerCase().includes(q) ||
        b.guestEmail.toLowerCase().includes(q) ||
        b.roomName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalInventoryUnits = rooms.reduce((sum, r) => sum + r.totalUnits, 0);
  const openSuitesCount = rooms.filter((r) => r.isAvailable).length;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      {/* Admin Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E3E1DA]">
        <div>
          <p className="text-xs font-medium text-[#8E6D3B] mb-1">
            Concierge Management · {adminUser.email}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#131517]">
            Property &amp; Reservations Console
          </h1>
          <p className="text-xs text-[#52555A] mt-1.5">
            {health?.storageMode === 'mongodb-atlas'
              ? 'MongoDB Atlas Connected'
              : 'Preview Memory Mode (MONGODB_URI Optional in Dev)'}
            <span aria-hidden="true"> · </span>
            DEMO UPI Payment Mode (INR ₹ · No Real Gateway)
            <span aria-hidden="true"> · </span>
            {health?.smtpConfigured
              ? health.smtpVerified
                ? 'SMTP Mail Verified'
                : 'SMTP Configured (Check Credentials)'
              : 'Email Disabled (SMTP Optional)'}
          </p>
          {health?.warnings && health.warnings.length > 0 && (
            <p className="text-xs text-[#B45309] mt-1">
              Configuration warning: {health.warnings.join(' · ')}
            </p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#E3E1DA] bg-[#FFFFFF] text-[#131517] hover:bg-[#F0EFEA] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Data
          </button>
          <button
            type="button"
            onClick={onAdminSignOut}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#E3E1DA] bg-[#FFFFFF] text-[#131517] hover:bg-[#F0EFEA] cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-5">
          <p className="text-xs text-[#52555A]">Confirmed Stays</p>
          <p className="font-mono text-2xl font-medium text-[#131517] tabular-nums mt-1">
            {summary.activeReservations}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-5">
          <p className="text-xs text-[#52555A]">Simulated Demo Revenue (₹)</p>
          <p className="font-mono text-2xl font-medium text-[#B45309] tabular-nums mt-1">
            {formatINR(summary.demoRevenue)}
          </p>
          <p className="text-[11px] font-mono text-[#52555A] mt-0.5">
            DEMO ONLY – Not Real
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-5">
          <p className="text-xs text-[#52555A]">Open Suite Categories</p>
          <p className="font-mono text-2xl font-medium text-[#131517] tabular-nums mt-1">
            {openSuitesCount} / {rooms.length}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-5">
          <p className="text-xs text-[#52555A]">Total Suite Units</p>
          <p className="font-mono text-2xl font-medium text-[#131517] tabular-nums mt-1">
            {totalInventoryUnits}
          </p>
        </div>
      </div>

      {/* Workspace Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#EAE8E1] border border-[#E3E1DA] self-start">
          <button
            type="button"
            onClick={() => setActiveTab('bookings')}
            className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'bookings'
                ? 'bg-[#FFFFFF] text-[#131517] shadow-xs'
                : 'text-[#52555A] hover:text-[#131517]'
            }`}
          >
            Guest Reservations ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'rooms'
                ? 'bg-[#FFFFFF] text-[#131517] shadow-xs'
                : 'text-[#52555A] hover:text-[#131517]'
            }`}
          >
            Suites &amp; Pricing ({rooms.length})
          </button>
        </div>

        {activeTab === 'rooms' && (
          <button
            type="button"
            onClick={openCreateRoom}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#131517] text-[#F7F7F4] hover:bg-[#2A2D31] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Suite Category
          </button>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm"
        >
          {actionError}
        </div>
      )}

      {/* TAB 1: BOOKINGS MANAGEMENT */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#52555A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search by Booking ID, guest name, email, or suite..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FFFFFF] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
              />
            </div>

            <select
              aria-label="Filter bookings by status"
              value={bookingStatusFilter}
              onChange={(e) => setBookingStatusFilter(e.target.value as 'All' | BookingStatus)}
              className="px-4 py-2.5 text-sm bg-[#FFFFFF] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
            >
              <option value="All">All Statuses</option>
              {BOOKING_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {loadingData ? (
            <div className="h-48 bg-[#FFFFFF] border border-[#E3E1DA] animate-pulse" />
          ) : filteredBookings.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-12 text-center">
              <p className="font-serif text-2xl text-[#131517] mb-1">No Reservations Found</p>
              <p className="text-sm text-[#52555A]">
                Customer reservations and simulated DEMO UPI payments will appear here in real time.
              </p>
            </div>
          ) : (
            <div className="bg-[#FFFFFF] border border-[#E3E1DA] overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="border-b border-[#E3E1DA] text-xs font-medium text-[#52555A] bg-[#F7F7F4]">
                    <th className="py-3.5 px-4">Reference</th>
                    <th className="py-3.5 px-4">Guest</th>
                    <th className="py-3.5 px-4">Suite</th>
                    <th className="py-3.5 px-4">Dates</th>
                    <th className="py-3.5 px-4 text-right">Total</th>
                    <th className="py-3.5 px-4">Payment</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E1DA] text-sm">
                  {filteredBookings.map((bk) => (
                    <tr key={bk.bookingId} className="hover:bg-[#F7F7F4]/60">
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#131517] tabular-nums whitespace-nowrap">
                        {bk.bookingId}
                        <span className="block text-[10px] font-semibold text-[#B45309]">
                          DEMO ONLY
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#131517]">{bk.guestName}</div>
                        <div className="text-xs text-[#52555A]">{bk.guestEmail}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-[#131517]">{bk.roomName}</div>
                        <div className="text-xs text-[#52555A] tabular-nums">
                          {bk.guestsCount} {bk.guestsCount === 1 ? 'guest' : 'guests'} · {bk.nights}n
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#131517] tabular-nums whitespace-nowrap">
                        {bk.checkIn} → {bk.checkOut}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-[#131517] tabular-nums whitespace-nowrap">
                        {formatINR(bk.totalPrice)}
                        <span className="block text-[10px] font-normal text-[#B45309]">
                          DEMO
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div>
                          <span
                            className={
                              bk.paymentStatus === 'failed'
                                ? 'text-[#B91C1C] font-medium'
                                : 'text-[#B45309] font-medium'
                            }
                          >
                            {bk.paymentStatus === 'paid'
                              ? 'DEMO UPI · Paid'
                              : bk.paymentStatus === 'failed'
                                ? 'DEMO UPI · Failed'
                                : 'DEMO UPI · Unpaid'}
                          </span>
                          <span className="block text-[10px] text-[#52555A] font-mono">
                            {bk.demoTransactionId ? bk.demoTransactionId : 'Not Real'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          aria-label={`Update status for ${bk.bookingId}`}
                          value={bk.status}
                          onChange={(e) =>
                            void handleStatusUpdate(bk.bookingId, e.target.value as BookingStatus)
                          }
                          className={`px-2.5 py-1.5 text-xs font-medium bg-[#F7F7F4] border border-[#E3E1DA] cursor-pointer focus:outline-none focus:border-[#8E6D3B] ${
                            STATUS_TEXT_COLOR[bk.status]
                          }`}
                        >
                          {BOOKING_STATUSES.map((st) => (
                            <option key={st} value={st} className="text-[#131517]">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ROOMS & PRICING MANAGEMENT */}
      {activeTab === 'rooms' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {rooms.map((room) => (
            <article
              key={room.id}
              className="bg-[#FFFFFF] border border-[#E3E1DA] flex flex-col sm:flex-row overflow-hidden"
            >
              <div className="sm:w-44 aspect-[4/3] sm:aspect-auto shrink-0">
                <LuxuryImage
                  src={room.imageUrl}
                  alt={room.name}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs text-[#52555A]">
                      <span>{room.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">{room.totalUnits} units</span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={`font-medium ${
                          room.isAvailable ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {room.isAvailable ? 'Open' : 'Closed'}
                      </span>
                    </div>
                    <span className="font-mono text-base font-medium text-[#131517] tabular-nums">
                      {formatINR(room.pricePerNight)}/nt
                    </span>
                  </div>

                  <h3 className="font-serif text-xl text-[#131517] mt-1">{room.name}</h3>
                  <p className="text-xs text-[#52555A] mt-1 line-clamp-2">{room.tagline}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E3E1DA]">
                  <button
                    type="button"
                    onClick={() => void handleToggleRoomAvailability(room)}
                    className="px-3 py-1.5 text-xs font-medium border border-[#E3E1DA] bg-[#F7F7F4] text-[#131517] hover:bg-[#EAE8E1] cursor-pointer whitespace-nowrap"
                  >
                    {room.isAvailable ? 'Pause Bookings' : 'Reopen Suite'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditRoom(room)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E3E1DA] text-[#131517] hover:bg-[#F7F7F4] cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit Rate &amp; Details
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRoom(room)}
                    aria-label={`Delete ${room.name}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* CREATE / EDIT SUITE MODAL */}
      {showRoomForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="room-editor-title"
        >
          <div className="w-full max-w-2xl bg-[#FFFFFF] border border-[#E3E1DA] shadow-2xl p-6 sm:p-8 my-8 relative">
            <button
              type="button"
              onClick={() => setShowRoomForm(false)}
              aria-label="Close suite editor"
              className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center text-[#52555A] hover:text-[#131517] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 id="room-editor-title" className="font-serif text-3xl text-[#131517] mb-5">
              {editingRoom ? `Edit ${editingRoom.name}` : 'Add New Suite Category'}
            </h2>

            <form onSubmit={handleSaveRoom} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52555A] mb-1">
                    Suite Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={roomForm.name}
                    onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52555A] mb-1">
                    Category
                  </label>
                  <select
                    value={roomForm.category}
                    onChange={(e) =>
                      setRoomForm({ ...roomForm, category: e.target.value as RoomCategory })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517]"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#52555A] mb-1">
                    Rate / Night (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    max={500000}
                    value={roomForm.pricePerNight}
                    onChange={(e) =>
                      setRoomForm({ ...roomForm, pricePerNight: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F4] border border-[#E3E1DA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52555A] mb-1">
                    Max Guests
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={12}
                    value={roomForm.maxGuests}
                    onChange={(e) =>
                      setRoomForm({ ...roomForm, maxGuests: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F4] border border-[#E3E1DA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52555A] mb-1">
                    Total Units
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={50}
                    value={roomForm.totalUnits}
                    onChange={(e) =>
                      setRoomForm({ ...roomForm, totalUnits: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F4] border border-[#E3E1DA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52555A] mb-1">
                    Area (sqm)
                  </label>
                  <input
                    type="number"
                    required
                    min={20}
                    max={2000}
                    value={roomForm.sizeSqm}
                    onChange={(e) =>
                      setRoomForm({ ...roomForm, sizeSqm: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F7F7F4] border border-[#E3E1DA]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52555A] mb-1">
                  Editorial Tagline
                </label>
                <input
                  type="text"
                  value={roomForm.tagline}
                  onChange={(e) => setRoomForm({ ...roomForm, tagline: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#F7F7F4] border border-[#E3E1DA]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52555A] mb-1">
                  Suite Description
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={roomForm.description}
                  onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#F7F7F4] border border-[#E3E1DA]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52555A] mb-1">
                    Suite Photography Preset
                  </label>
                  <select
                    value={roomForm.imageUrl}
                    onChange={(e) => setRoomForm({ ...roomForm, imageUrl: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#F7F7F4] border border-[#E3E1DA]"
                  >
                    {SUITE_IMAGES.map((img) => (
                      <option key={img.url} value={img.url}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52555A] mb-1">
                    View &amp; Orientation
                  </label>
                  <input
                    type="text"
                    value={roomForm.view}
                    onChange={(e) => setRoomForm({ ...roomForm, view: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#F7F7F4] border border-[#E3E1DA]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52555A] mb-1">
                  Amenities (comma-separated)
                </label>
                <input
                  type="text"
                  value={roomForm.amenitiesText}
                  onChange={(e) => setRoomForm({ ...roomForm, amenitiesText: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#F7F7F4] border border-[#E3E1DA]"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-[#131517] cursor-pointer">
                <input
                  type="checkbox"
                  checked={roomForm.isAvailable}
                  onChange={(e) => setRoomForm({ ...roomForm, isAvailable: e.target.checked })}
                  className="w-4 h-4 accent-[#131517]"
                />
                Open for customer reservations
              </label>

              <div className="pt-4 flex justify-end gap-3 border-t border-[#E3E1DA]">
                <button
                  type="button"
                  onClick={() => setShowRoomForm(false)}
                  className="px-5 py-2.5 text-sm border border-[#E3E1DA] text-[#131517] hover:bg-[#F7F7F4] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRoom}
                  className="px-6 py-2.5 text-sm font-medium bg-[#131517] text-[#F7F7F4] hover:bg-[#2A2D31] disabled:opacity-50 cursor-pointer"
                >
                  {savingRoom ? 'Saving...' : editingRoom ? 'Save Changes' : 'Create Suite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
