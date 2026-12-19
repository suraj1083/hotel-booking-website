import { Calendar, QrCode, LogOut, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { hotelApi } from '../services/api';
import type { Booking, BookingStatus, User } from '../types/hotel';
import { formatINR } from '../utils/currency';
import { DemoUpiPaymentStep } from './DemoUpiPaymentStep';
import { LuxuryImage } from './LuxuryImage';

interface CustomerDashboardProps {
  customerUser: User | null;
  customerToken: string | null;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onSignOut: () => void;
  onExploreSuites: () => void;
}

const STATUS_STYLE: Record<BookingStatus, string> = {
  'Pending Payment': 'text-[#B45309]',
  Confirmed: 'text-[#15803D]',
  'Checked In': 'text-[#8E6D3B]',
  Completed: 'text-[#52555A]',
  Cancelled: 'text-[#B91C1C]',
};

export function CustomerDashboard({
  customerUser,
  customerToken,
  onOpenAuth,
  onSignOut,
  onExploreSuites,
}: CustomerDashboardProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<'All' | BookingStatus>('All');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [resumingId, setResumingId] = useState<string | null>(null);
  const [resumeDemoModal, setResumeDemoModal] = useState<{
    booking: Booking;
    demoQrPayload: string;
  } | null>(null);

  const loadBookings = useCallback(async () => {
    if (!customerToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await hotelApi.getMyBookings(customerToken);
      setBookings(res.bookings);
    } catch (err: any) {
      setError(err?.message || 'Unable to load your reservations.');
    } finally {
      setLoading(false);
    }
  }, [customerToken]);

  useEffect(() => {
    if (customerToken && customerUser) {
      void loadBookings();
    } else {
      setBookings([]);
    }
  }, [customerToken, customerUser, loadBookings]);

  const handleCancelBooking = async (bookingId: string) => {
    if (!customerToken) return;
    setCancellingId(bookingId);
    setError('');
    setNotice('');
    try {
      const { booking } = await hotelApi.cancelMyBooking(customerToken, bookingId);
      setBookings((prev) =>
        prev.map((item) => (item.bookingId === bookingId ? booking : item))
      );
      setConfirmCancelId(null);
    } catch (err: any) {
      setError(err?.message || 'Unable to cancel reservation.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleOpenDemoQr = async (booking: Booking) => {
    if (!customerToken) return;
    setResumingId(booking.bookingId);
    setError('');
    setNotice('');
    try {
      const session = await hotelApi.resumeDemoUpiPayment(customerToken, booking.bookingId);
      setResumeDemoModal({
        booking: session.booking,
        demoQrPayload: session.demoQrPayload,
      });
    } catch (err: any) {
      setError(err?.message || 'Unable to reopen DEMO UPI QR screen.');
    } finally {
      setResumingId(null);
    }
  };

  if (!customerUser || !customerToken) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-8 py-16 sm:py-24">
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-8 sm:p-12 text-center">
          <p className="text-xs font-medium text-[#8E6D3B] mb-2">Aurelia Guest Portal</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#131517] mb-3">
            Manage Your Stays &amp; Itineraries
          </h1>
          <p className="text-sm text-[#52555A] max-w-md mx-auto mb-8 leading-relaxed">
            Sign in with your guest registry credentials to view upcoming reservations, simulate DEMO UPI QR payments, or modify your stay.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="w-full sm:w-auto px-6 py-3 bg-[#131517] text-[#F7F7F4] text-sm font-medium hover:bg-[#2A2D31] transition-colors cursor-pointer"
            >
              Guest Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="w-full sm:w-auto px-6 py-3 border border-[#E3E1DA] text-[#131517] text-sm font-medium hover:bg-[#F7F7F4] transition-colors cursor-pointer"
            >
              Create Guest Account
            </button>
          </div>
        </div>
      </section>
    );
  }

  const filteredBookings =
    filter === 'All' ? bookings : bookings.filter((b) => b.status === filter);

  const upcomingCount = bookings.filter(
    (b) => b.status === 'Confirmed' || b.status === 'Checked In'
  ).length;

  const totalDemoPaid = bookings
    .filter((b) => b.paymentStatus === 'paid' && b.status !== 'Cancelled')
    .reduce((sum, b) => sum + (b.amountPaid || b.totalPrice), 0);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-8">
      {/* Guest Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E3E1DA]">
        <div>
          <p className="text-xs font-medium text-[#8E6D3B] mb-1">Guest Portal</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#131517]">
            Welcome, {customerUser.name}
          </h1>
          <p className="text-sm text-[#52555A] mt-1">
            {customerUser.email}
            {customerUser.phone ? ` · ${customerUser.phone}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void loadBookings()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#E3E1DA] bg-[#FFFFFF] text-[#131517] hover:bg-[#F0EFEA] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#E3E1DA] bg-[#FFFFFF] text-[#131517] hover:bg-[#F0EFEA] cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-5">
          <p className="text-xs text-[#52555A]">Confirmed Stays (DEMO)</p>
          <p className="font-mono text-2xl font-medium text-[#131517] tabular-nums mt-1">
            {upcomingCount}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-5">
          <p className="text-xs text-[#52555A]">Total Stays Recorded</p>
          <p className="font-mono text-2xl font-medium text-[#131517] tabular-nums mt-1">
            {bookings.length}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-5">
          <p className="text-xs text-[#52555A]">Simulated Demo Payments</p>
          <p className="font-mono text-2xl font-medium text-[#B45309] tabular-nums mt-1">
            {formatINR(totalDemoPaid)}
          </p>
          <p className="text-[11px] font-mono text-[#52555A] mt-0.5">
            DEMO ONLY – Not Real Money
          </p>
        </div>
      </div>

      {/* Segmented Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAE8E1] border border-[#E3E1DA]">
          {(
            ['All', 'Pending Payment', 'Confirmed', 'Checked In', 'Completed', 'Cancelled'] as const
          ).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab
                  ? 'bg-[#FFFFFF] text-[#131517] shadow-xs'
                  : 'text-[#52555A] hover:text-[#131517]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onExploreSuites}
          className="px-5 py-2.5 text-xs font-medium bg-[#131517] text-[#F7F7F4] hover:bg-[#2A2D31] transition-colors cursor-pointer whitespace-nowrap"
        >
          Book Another Suite
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="px-4 py-3 bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-sm"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm"
        >
          {error}
        </div>
      )}

      {/* Bookings List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-36 bg-[#FFFFFF] border border-[#E3E1DA] animate-pulse p-6"
            />
          ))}
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-12 text-center">
          <Calendar className="w-8 h-8 text-[#8E6D3B] mx-auto mb-3 stroke-[1.25]" />
          <h2 className="font-serif text-2xl text-[#131517] mb-2">
            {filter === 'All'
              ? 'No Reservations on File'
              : `No ${filter} Reservations`}
          </h2>
          <p className="text-sm text-[#52555A] max-w-md mx-auto mb-6">
            Explore our cliffside suites and courtyard villas to reserve your upcoming retreat using the DEMO UPI QR simulator.
          </p>
          <button
            type="button"
            onClick={onExploreSuites}
            className="px-6 py-3 text-sm font-medium bg-[#131517] text-[#F7F7F4] hover:bg-[#2A2D31] cursor-pointer"
          >
            Explore Available Suites
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((booking) => (
            <article
              key={booking.bookingId}
              className="bg-[#FFFFFF] border border-[#E3E1DA] grid grid-cols-1 md:grid-cols-12 overflow-hidden"
            >
              <div className="md:col-span-3 aspect-[4/3] md:aspect-auto">
                <LuxuryImage
                  src={booking.roomImageUrl}
                  alt={booking.roomName}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="md:col-span-9 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#52555A] mb-1">
                      <span className="font-mono text-[#131517] font-medium tabular-nums">
                        {booking.bookingId} (DEMO)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{booking.roomCategory}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${STATUS_STYLE[booking.status]}`}>
                        {booking.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          booking.paymentStatus === 'failed'
                            ? 'text-[#B91C1C] font-medium'
                            : 'text-[#B45309] font-medium'
                        }
                      >
                        {booking.paymentStatus === 'paid'
                          ? 'DEMO UPI · Paid (Not Real)'
                          : booking.paymentStatus === 'failed'
                            ? 'DEMO UPI · Failed (Not Real)'
                            : 'DEMO UPI · Unpaid (DEMO)'}
                      </span>
                    </div>
                    <h3 className="font-serif text-2xl text-[#131517]">{booking.roomName}</h3>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-xs text-[#52555A]">
                      {booking.paymentStatus === 'paid'
                        ? 'Simulated Total (DEMO)'
                        : 'Demo Amount (INR)'}
                    </p>
                    <p className="font-mono text-xl font-medium text-[#131517] tabular-nums">
                      {formatINR(booking.totalPrice)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-[#E3E1DA] text-xs">
                  <div>
                    <span className="block text-[#52555A]">Check-In</span>
                    <span className="font-mono text-[#131517] tabular-nums mt-0.5 block">
                      {booking.checkIn}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#52555A]">Check-Out</span>
                    <span className="font-mono text-[#131517] tabular-nums mt-0.5 block">
                      {booking.checkOut}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#52555A]">Duration</span>
                    <span className="font-mono text-[#131517] tabular-nums mt-0.5 block">
                      {booking.nights} {booking.nights === 1 ? 'night' : 'nights'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#52555A]">Party Size</span>
                    <span className="text-[#131517] tabular-nums mt-0.5 block">
                      {booking.guestsCount}{' '}
                      {booking.guestsCount === 1 ? 'Guest' : 'Guests'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-[#52555A]">
                    {booking.specialRequests
                      ? `Requests: ${booking.specialRequests}`
                      : booking.demoTransactionId
                        ? `DEMO Ref: ${booking.demoTransactionId} (Simulated — Not Real)`
                        : 'DEMO ONLY – Open the dummy UPI QR screen to simulate payment.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {booking.status === 'Pending Payment' && (
                      <button
                        type="button"
                        disabled={resumingId === booking.bookingId}
                        onClick={() => void handleOpenDemoQr(booking)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#131517] text-[#F7F7F4] hover:bg-[#2A2D31] cursor-pointer whitespace-nowrap"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        {resumingId === booking.bookingId
                          ? 'Loading...'
                          : 'Pay Now (Demo QR)'}
                      </button>
                    )}

                    {(booking.status === 'Confirmed' ||
                      booking.status === 'Pending Payment') && (
                      <>
                        {confirmCancelId === booking.bookingId ? (
                          <>
                            <button
                              type="button"
                              disabled={cancellingId === booking.bookingId}
                              onClick={() => void handleCancelBooking(booking.bookingId)}
                              className="px-3.5 py-2 text-xs font-medium bg-[#B91C1C] text-white hover:bg-[#991B1B] cursor-pointer whitespace-nowrap"
                            >
                              {cancellingId === booking.bookingId
                                ? 'Cancelling...'
                                : 'Confirm Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="px-3.5 py-2 text-xs font-medium border border-[#E3E1DA] text-[#131517] hover:bg-[#F7F7F4] cursor-pointer whitespace-nowrap"
                            >
                              Keep Stay
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(booking.bookingId)}
                            className="px-4 py-2 text-xs font-medium border border-[#E3E1DA] text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap"
                          >
                            Cancel Reservation
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Resume Demo UPI QR Modal */}
      {resumeDemoModal && customerToken && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl bg-[#FFFFFF] border border-[#E3E1DA] shadow-2xl p-6 sm:p-8 relative my-8">
            <button
              type="button"
              onClick={() => setResumeDemoModal(null)}
              aria-label="Close demo payment dialog"
              className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center text-[#52555A] hover:text-[#131517] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <DemoUpiPaymentStep
              booking={resumeDemoModal.booking}
              demoQrPayload={resumeDemoModal.demoQrPayload}
              authToken={customerToken}
              onCancelCheckout={() => setResumeDemoModal(null)}
              onSimulationFailure={(updatedBooking) => {
                setBookings((prev) =>
                  prev.map((item) =>
                    item.bookingId === updatedBooking.bookingId ? updatedBooking : item
                  )
                );
                setResumeDemoModal((prev) =>
                  prev ? { ...prev, booking: updatedBooking } : null
                );
              }}
              onSimulationSuccess={(confirmedBooking) => {
                setBookings((prev) =>
                  prev.map((item) =>
                    item.bookingId === confirmedBooking.bookingId ? confirmedBooking : item
                  )
                );
                setResumeDemoModal(null);
                setNotice(
                  `DEMO ONLY – NOT REAL: Simulated confirmation recorded for ${confirmedBooking.bookingId} (${confirmedBooking.demoTransactionId || 'DEMO'}). No real money was collected.`
                );
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
