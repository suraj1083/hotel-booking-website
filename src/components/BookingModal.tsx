import { CheckCircle2, Eye, EyeOff, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { hotelApi } from '../services/api';
import type { Booking, Room, User } from '../types/hotel';
import { formatINR } from '../utils/currency';
import { DemoUpiPaymentStep } from './DemoUpiPaymentStep';
import { LuxuryImage } from './LuxuryImage';

interface BookingModalProps {
  room: Room;
  initialCheckIn: string;
  initialCheckOut: string;
  initialGuests: number;
  customerUser: User | null;
  customerToken: string | null;
  onAuthenticated: (token: string, user: User) => void;
  onBookingCreated: (booking: Booking) => void;
  onViewMyStays: () => void;
  onClose: () => void;
}

function calcNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.round((end - start) / (24 * 60 * 60 * 1000));
}

export function BookingModal({
  room,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  customerUser,
  customerToken,
  onAuthenticated,
  onBookingCreated,
  onViewMyStays,
  onClose,
}: BookingModalProps) {
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guestsCount, setGuestsCount] = useState(Math.min(initialGuests, room.maxGuests));
  const [guestPhone, setGuestPhone] = useState(customerUser?.phone || '');
  const [specialRequests, setSpecialRequests] = useState('');

  // Inline customer authentication state if guest is not yet signed in
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Step 2: DEMO UPI QR session (no real payment gateway)
  const [demoSession, setDemoSession] = useState<{
    booking: Booking;
    demoQrPayload: string;
    authToken: string;
  } | null>(null);

  // Step 3: Confirmed DEMO reservation
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  const nights = useMemo(() => calcNights(checkIn, checkOut), [checkIn, checkOut]);
  const estimatedTotal = nights * room.pricePerNight;
  const todayIso = new Date().toISOString().slice(0, 10);

  const handleProceedToDemoUpi = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (nights < 1) {
      setError('Please select a check-out date after your check-in date.');
      return;
    }

    setSubmitting(true);
    try {
      let activeToken = customerToken;
      if (!activeToken || !customerUser) {
        if (authMode === 'register') {
          const authRes = await hotelApi.registerCustomer({
            name: authName,
            email: authEmail,
            phone: guestPhone,
            password: authPassword,
          });
          activeToken = authRes.token;
          onAuthenticated(authRes.token, authRes.user);
        } else {
          const authRes = await hotelApi.loginCustomer({
            email: authEmail,
            password: authPassword,
          });
          activeToken = authRes.token;
          onAuthenticated(authRes.token, authRes.user);
        }
      }

      const res = await hotelApi.createDemoUpiIntent(activeToken, {
        roomId: room.id,
        checkIn,
        checkOut,
        guestsCount,
        guestPhone,
        specialRequests,
      });

      setDemoSession({
        booking: res.booking,
        demoQrPayload: res.demoQrPayload,
        authToken: activeToken,
      });
      onBookingCreated(res.booking);
    } catch (err: any) {
      setError(err?.message || 'Unable to open DEMO UPI QR payment screen.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-3xl bg-[#FFFFFF] border border-[#E3E1DA] shadow-2xl my-8 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close reservation dialog"
          className="absolute top-4 right-4 z-10 w-10 h-10 flex items-center justify-center bg-[#FFFFFF]/90 text-[#131517] hover:bg-[#F0EFEA] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {confirmedBooking ? (
          <div className="p-6 sm:p-10">
            <div className="flex items-start gap-4 pb-6 border-b border-[#E3E1DA]">
              <CheckCircle2 className="w-8 h-8 text-[#B45309] shrink-0 mt-1" />
              <div>
                <p className="text-xs font-medium text-[#B45309] uppercase tracking-wide mb-1">
                  DEMO ONLY · Simulated Confirmation (Not Real)
                </p>
                <h2 id="booking-modal-title" className="font-serif text-3xl text-[#131517]">
                  Demo Reservation Confirmed
                </h2>
                <p className="text-sm text-[#52555A] mt-1">
                  This booking was confirmed using a simulated DEMO UPI QR payment. No real money was collected or transferred.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-[#E3E1DA]">
              <div>
                <p className="text-xs text-[#52555A]">Confirmation Reference</p>
                <p className="font-mono text-xl font-medium text-[#131517] tabular-nums mt-1">
                  {confirmedBooking.bookingId} (DEMO)
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52555A]">Guest</p>
                <p className="text-sm font-medium text-[#131517] mt-1">
                  {confirmedBooking.guestName} · {confirmedBooking.guestEmail}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52555A]">Suite Reserved</p>
                <p className="text-sm font-medium text-[#131517] mt-1">
                  {confirmedBooking.roomName}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52555A]">Dates of Stay</p>
                <p className="font-mono text-sm text-[#131517] tabular-nums mt-1">
                  {confirmedBooking.checkIn} to {confirmedBooking.checkOut} (
                  {confirmedBooking.nights}{' '}
                  {confirmedBooking.nights === 1 ? 'night' : 'nights'})
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52555A]">Demo Transaction Reference</p>
                <p className="font-mono text-xs text-[#131517] tabular-nums mt-1">
                  {confirmedBooking.demoTransactionId || 'DEMO-UPI'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52555A]">Simulated Amount (INR · DEMO)</p>
                <p className="font-mono text-lg font-medium text-[#B45309] tabular-nums mt-1">
                  {formatINR(confirmedBooking.amountPaid)} (DEMO)
                </p>
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-3 text-sm font-medium border border-[#E3E1DA] text-[#131517] hover:bg-[#F7F7F4] cursor-pointer"
              >
                Continue Exploring
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewMyStays();
                }}
                className="px-6 py-3 text-sm font-medium bg-[#131517] text-[#F7F7F4] hover:bg-[#2A2D31] cursor-pointer"
              >
                Manage in Guest Portal
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left Summary Column */}
            <div className="md:col-span-5 bg-[#F7F7F4] p-6 border-b md:border-b-0 md:border-r border-[#E3E1DA] flex flex-col justify-between">
              <div>
                <div className="aspect-[4/3] overflow-hidden mb-4 border border-[#E3E1DA]">
                  <LuxuryImage
                    src={room.imageUrl}
                    alt={room.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs text-[#8E6D3B] font-medium mb-1">
                  {room.category} · {room.sizeSqm} sqm
                </p>
                <h2 id="booking-modal-title" className="font-serif text-2xl text-[#131517]">
                  {room.name}
                </h2>
                <p className="text-xs text-[#52555A] mt-2 leading-relaxed">{room.tagline}</p>
              </div>

              <div className="mt-6 pt-5 border-t border-[#E3E1DA] space-y-2 text-sm">
                <div className="flex justify-between text-[#52555A]">
                  <span>Nightly rate</span>
                  <span className="font-mono tabular-nums text-[#131517]">
                    {formatINR(room.pricePerNight)}
                  </span>
                </div>
                <div className="flex justify-between text-[#52555A]">
                  <span>Duration</span>
                  <span className="font-mono tabular-nums text-[#131517]">
                    {nights > 0 ? `${nights} ${nights === 1 ? 'night' : 'nights'}` : 'Select dates'}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E3E1DA] font-medium text-[#131517]">
                  <span>Total (INR · DEMO)</span>
                  <span className="font-mono text-base tabular-nums">
                    {nights > 0 ? formatINR(estimatedTotal) : '—'}
                  </span>
                </div>
                <p className="text-xs text-[#52555A] pt-1">
                  DEMO ONLY · Simulated UPI QR payment in INR. No real money is collected or transferred.
                </p>
              </div>
            </div>

            {/* Right Step Column */}
            <div className="md:col-span-7 p-6 sm:p-8">
              {demoSession ? (
                <DemoUpiPaymentStep
                  booking={demoSession.booking}
                  demoQrPayload={demoSession.demoQrPayload}
                  authToken={demoSession.authToken}
                  onCancelCheckout={() => {
                    onClose();
                    onViewMyStays();
                  }}
                  onSimulationFailure={(updatedBooking) => {
                    setDemoSession((prev) =>
                      prev ? { ...prev, booking: updatedBooking } : prev
                    );
                    onBookingCreated(updatedBooking);
                  }}
                  onSimulationSuccess={(confirmed) => {
                    setConfirmedBooking(confirmed);
                    onBookingCreated(confirmed);
                  }}
                />
              ) : (
                <form onSubmit={handleProceedToDemoUpi} className="space-y-5">
                  <div>
                    <p className="text-xs font-medium text-[#8E6D3B] mb-0.5">
                      Step 1 of 2 · Guest &amp; Stay Details
                    </p>
                    <h3 className="font-serif text-2xl text-[#131517]">Reservation Details</h3>
                  </div>

                  <div
                    role="note"
                    className="px-3.5 py-2.5 bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs leading-relaxed"
                  >
                    <span className="font-semibold">DEMO ONLY · UPI QR:</span> Click{' '}
                    <span className="font-medium">Pay Now</span> to open the dummy UPI QR screen (INR). No real payment gateway or bank account is connected.
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="px-3.5 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs"
                    >
                      {error}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="bk-checkin" className="block text-xs font-medium text-[#52555A] mb-1">
                        Check-In Date
                      </label>
                      <input
                        id="bk-checkin"
                        type="date"
                        required
                        min={todayIso}
                        value={checkIn}
                        onChange={(e) => setCheckIn(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                      />
                    </div>
                    <div>
                      <label htmlFor="bk-checkout" className="block text-xs font-medium text-[#52555A] mb-1">
                        Check-Out Date
                      </label>
                      <input
                        id="bk-checkout"
                        type="date"
                        required
                        min={checkIn || todayIso}
                        value={checkOut}
                        onChange={(e) => setCheckOut(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="bk-guests" className="block text-xs font-medium text-[#52555A] mb-1">
                        Guests (Max {room.maxGuests})
                      </label>
                      <select
                        id="bk-guests"
                        value={guestsCount}
                        onChange={(e) => setGuestsCount(Number(e.target.value))}
                        className="w-full px-3 py-2.5 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                      >
                        {Array.from({ length: room.maxGuests }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>
                            {n} {n === 1 ? 'Guest' : 'Guests'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="bk-phone" className="block text-xs font-medium text-[#52555A] mb-1">
                        Contact Phone
                      </label>
                      <input
                        id="bk-phone"
                        type="tel"
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-3 py-2.5 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                      />
                    </div>
                  </div>

                  {customerUser ? (
                    <div className="px-3.5 py-2.5 bg-[#F7F7F4] border border-[#E3E1DA] text-xs text-[#52555A]">
                      Booking as{' '}
                      <span className="font-medium text-[#131517]">{customerUser.name}</span> (
                      {customerUser.email})
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-[#E3E1DA] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#131517]">
                          Guest Registry Account
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setAuthMode((prev) => (prev === 'register' ? 'login' : 'register'))
                          }
                          className="text-xs text-[#8E6D3B] hover:underline cursor-pointer"
                        >
                          {authMode === 'register'
                            ? 'Already registered? Sign in'
                            : 'New guest? Create account'}
                        </button>
                      </div>

                      {authMode === 'register' && (
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          placeholder="Full Name"
                          className="w-full px-3 py-2 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                        />
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="email"
                          required
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="Email Address"
                          className="w-full px-3 py-2 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                        />
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            placeholder="Password (8+ chars)"
                            className="w-full px-3 py-2 pr-9 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                          />
                          <button
                            type="button"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#52555A] p-1 cursor-pointer"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor="bk-notes" className="block text-xs font-medium text-[#52555A] mb-1">
                      Arrival Notes or Dietary Preferences (Optional)
                    </label>
                    <textarea
                      id="bk-notes"
                      rows={2}
                      maxLength={600}
                      value={specialRequests}
                      onChange={(e) => setSpecialRequests(e.target.value)}
                      placeholder="Private airport transfer, late check-in, or pillow preferences..."
                      className="w-full px-3 py-2 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || nights < 1}
                    className="w-full py-3.5 px-6 bg-[#131517] text-[#F7F7F4] text-sm font-medium hover:bg-[#2A2D31] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'Opening Demo UPI QR...'
                      : nights > 0
                        ? `Pay Now · ${formatINR(estimatedTotal)} (DEMO UPI)`
                        : 'Select Valid Dates to Continue'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
