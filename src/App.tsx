import { ArrowRight, Calendar, ChevronDown, ChevronUp, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { BookingModal } from './components/BookingModal';
import { CustomerDashboard } from './components/CustomerDashboard';
import { LuxuryImage } from './components/LuxuryImage';
import { Navbar } from './components/Navbar';
import { hotelApi } from './services/api';
import type { AppView, HealthStatus, Room, User } from './types/hotel';
import { formatINR } from './utils/currency';

function addDaysIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const CATEGORIES = ['All', 'Penthouse', 'Villa', 'Terrace Suite', 'Loft', 'Sanctuary'] as const;

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('storefront');
  const [health, setHealth] = useState<HealthStatus | null>(null);

  // Sessions held strictly in React memory
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerUser, setCustomerUser] = useState<User | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<User | null>(null);

  // Search criteria & live suite inventory
  const defaultCheckIn = useMemo(() => addDaysIso(1), []);
  const defaultCheckOut = useMemo(() => addDaysIso(4), []);
  const [checkIn, setCheckIn] = useState(defaultCheckIn);
  const [checkOut, setCheckOut] = useState(defaultCheckOut);
  const [guests, setGuests] = useState(2);
  const [category, setCategory] = useState<string>('All');

  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState('');
  const [searchNights, setSearchNights] = useState<number | null>(3);
  const [expandedRoomId, setExpandedRoomId] = useState<string | null>(null);

  // Modals & Deep Links
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [selectedRoomForBooking, setSelectedRoomForBooking] = useState<Room | null>(null);

  const fetchSuites = useCallback(
    async (opts?: { ci?: string; co?: string; g?: number; cat?: string }) => {
      const ci = opts?.ci ?? checkIn;
      const co = opts?.co ?? checkOut;
      const g = opts?.g ?? guests;
      const cat = opts?.cat ?? category;

      setRoomsLoading(true);
      setRoomsError('');
      try {
        const res = await hotelApi.searchRooms({
          checkIn: ci,
          checkOut: co,
          guests: g,
          category: cat,
        });
        setRooms(res.rooms);
        setSearchNights(res.search.nights);
      } catch (err: any) {
        setRoomsError(err?.message || 'Unable to verify suite availability.');
      } finally {
        setRoomsLoading(false);
      }
    },
    [checkIn, checkOut, guests, category]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlResetToken = params.get('resetToken');

    if (urlResetToken) {
      setResetToken(urlResetToken);
      setAuthModalMode('reset');
      window.history.replaceState({}, '', window.location.pathname);
    }

    hotelApi
      .getHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
    void fetchSuites({
      ci: defaultCheckIn,
      co: defaultCheckOut,
      g: 2,
      cat: 'All',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void fetchSuites();
    const el = document.getElementById('suites');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory);
    void fetchSuites({ cat: nextCategory });
  };

  const handleNavigate = (view: AppView, sectionId?: string) => {
    setActiveView(view);
    if (view === 'storefront' && sectionId) {
      setTimeout(() => {
        if (sectionId === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNavbarPrimary = () => {
    if (activeView !== 'storefront') {
      handleNavigate('storefront', 'top');
      return;
    }
    if (customerUser) {
      handleNavigate('customer');
      return;
    }
    setAuthModalMode('login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F4] text-[#131517]">
      <Navbar
        activeView={activeView}
        customerUser={customerUser}
        adminUser={adminUser}
        onNavigate={handleNavigate}
        onPrimaryAction={handleNavbarPrimary}
      />

      <main className="flex-1">
        {activeView === 'customer' && (
          <CustomerDashboard
            customerUser={customerUser}
            customerToken={customerToken}
            onOpenAuth={(mode = 'login') => setAuthModalMode(mode)}
            onSignOut={() => {
              setCustomerToken(null);
              setCustomerUser(null);
            }}
            onExploreSuites={() => handleNavigate('storefront', 'suites')}
          />
        )}

        {activeView === 'admin' && (
          <AdminDashboard
            adminUser={adminUser}
            adminToken={adminToken}
            health={health}
            onAdminAuthenticated={(token, user) => {
              setAdminToken(token);
              setAdminUser(user);
            }}
            onAdminSignOut={() => {
              setAdminToken(null);
              setAdminUser(null);
            }}
            onRoomsMutated={() => void fetchSuites()}
          />
        )}

        {activeView === 'storefront' && (
          <>
            {/* HERO SECTION */}
            <section className="relative min-h-[580px] lg:min-h-[680px] flex items-end">
              <div className="absolute inset-0">
                <LuxuryImage
                  src="/src/assets/images/hero_grand_hotel_1796732083074.jpg"
                  alt="Aurelia Cliffside limestone sanctuary overlooking the sea at twilight"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/20" />
              </div>

              <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-24 pb-10 sm:pb-14 space-y-8">
                <div className="max-w-2xl text-[#F7F7F4]">
                  <p className="text-xs tracking-[0.18em] uppercase text-[#E3C99A] mb-3">
                    Amalfi Coast · Private Coastal Sanctuary
                  </p>
                  <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-normal leading-[1.08] tracking-tight text-balance">
                    Carved Into Limestone Above the Quiet Sea
                  </h1>
                  <p className="text-sm sm:text-base text-[#E5E3DC] mt-4 max-w-xl leading-relaxed">
                    Nineteen private suites and courtyard villas designed for unhurried coastal living, thermal stillness, and discreet Mediterranean hospitality.
                  </p>
                </div>

                {/* LIVE AVAILABILITY SEARCH BAR */}
                <form
                  onSubmit={handleSearchSubmit}
                  className="bg-[#FFFFFF] border border-[#E3E1DA] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end shadow-xl"
                >
                  <div className="lg:col-span-3">
                    <label
                      htmlFor="search-checkin"
                      className="flex items-center gap-1.5 text-xs font-medium text-[#52555A] mb-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#8E6D3B]" />
                      Check-In Date
                    </label>
                    <input
                      id="search-checkin"
                      type="date"
                      required
                      min={addDaysIso(0)}
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                    />
                  </div>

                  <div className="lg:col-span-3">
                    <label
                      htmlFor="search-checkout"
                      className="flex items-center gap-1.5 text-xs font-medium text-[#52555A] mb-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#8E6D3B]" />
                      Check-Out Date
                    </label>
                    <input
                      id="search-checkout"
                      type="date"
                      required
                      min={checkIn || addDaysIso(1)}
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label
                      htmlFor="search-guests"
                      className="flex items-center gap-1.5 text-xs font-medium text-[#52555A] mb-1.5"
                    >
                      <Users className="w-3.5 h-3.5 text-[#8E6D3B]" />
                      Guests
                    </label>
                    <select
                      id="search-guests"
                      value={guests}
                      onChange={(e) => setGuests(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                    >
                      {[1, 2, 3, 4].map((num) => (
                        <option key={num} value={num}>
                          {num} {num === 1 ? 'Guest' : 'Guests'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <label
                      htmlFor="search-category"
                      className="block text-xs font-medium text-[#52555A] mb-1.5"
                    >
                      Residence Type
                    </label>
                    <select
                      id="search-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <button
                      type="submit"
                      className="w-full py-2.5 px-4 bg-[#131517] text-[#F7F7F4] text-sm font-medium hover:bg-[#2A2D31] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Check Availability
                    </button>
                  </div>
                </form>
              </div>
            </section>

            {/* SUITES & LIVE AVAILABILITY SECTION */}
            <section id="suites" className="max-w-7xl mx-auto px-4 sm:px-8 py-16 sm:py-24">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E3E1DA]">
                <div>
                  <p className="text-xs font-medium text-[#8E6D3B] mb-2">
                    Suites &amp; Residences
                  </p>
                  <h2 className="font-serif text-3xl sm:text-4xl text-[#131517] text-balance">
                    Available Sanctuaries for Your Dates
                  </h2>
                  <p className="text-sm text-[#52555A] mt-2 font-mono tabular-nums">
                    {searchNights
                      ? `${checkIn} to ${checkOut} · ${searchNights} ${
                          searchNights === 1 ? 'night' : 'nights'
                        } · ${guests} ${guests === 1 ? 'guest' : 'guests'}`
                      : 'Select check-in and check-out dates above to calculate stay rates'}
                  </p>
                </div>

                {/* Interactive Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAE8E1] border border-[#E3E1DA] self-start lg:self-auto">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleCategoryChange(cat)}
                      className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        category === cat
                          ? 'bg-[#FFFFFF] text-[#131517] shadow-xs'
                          : 'text-[#52555A] hover:text-[#131517]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {roomsError && (
                <div
                  role="alert"
                  className="mt-6 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm"
                >
                  {roomsError}
                </div>
              )}

              {roomsLoading ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-10">
                  {[1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="h-[460px] bg-[#FFFFFF] border border-[#E3E1DA] animate-pulse"
                    />
                  ))}
                </div>
              ) : rooms.length === 0 ? (
                <div className="mt-10 bg-[#FFFFFF] border border-[#E3E1DA] p-12 text-center">
                  <h3 className="font-serif text-2xl text-[#131517] mb-2">
                    No Suites Match Your Filter Criteria
                  </h3>
                  <p className="text-sm text-[#52555A] mb-6">
                    Adjust your guest capacity or residence category to view all coastal suites.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('All');
                      setGuests(1);
                      void fetchSuites({ cat: 'All', g: 1 });
                    }}
                    className="px-6 py-3 text-sm font-medium bg-[#131517] text-[#F7F7F4] hover:bg-[#2A2D31] cursor-pointer"
                  >
                    Show All Suites
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-10">
                  {rooms.map((room) => {
                    const isExpanded = expandedRoomId === room.id;
                    const availableUnits = room.availableUnits ?? room.totalUnits;
                    const canBook = room.bookableForDates !== false && room.isAvailable && availableUnits > 0;

                    return (
                      <article
                        key={room.id}
                        className="bg-[#FFFFFF] border border-[#E3E1DA] flex flex-col justify-between"
                      >
                        <div>
                          <div className="aspect-[4/3] overflow-hidden border-b border-[#E3E1DA]">
                            <LuxuryImage
                              src={room.imageUrl}
                              alt={room.name}
                              className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                            />
                          </div>

                          <div className="p-6 sm:p-8">
                            {/* Unboxed Metadata Line */}
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52555A] mb-2">
                              <span className="text-[#8E6D3B] font-medium">{room.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{room.sizeSqm} sqm</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">Up to {room.maxGuests} guests</span>
                              <span aria-hidden="true">·</span>
                              <span>{room.view}</span>
                            </div>

                            <div className="flex items-start justify-between gap-4">
                              <h3 className="font-serif text-2xl sm:text-3xl text-[#131517]">
                                {room.name}
                              </h3>
                              <div className="text-right shrink-0">
                                <span className="font-mono text-lg font-medium text-[#131517] tabular-nums">
                                  {formatINR(room.pricePerNight)}
                                </span>
                                <span className="block text-xs text-[#52555A]">per night</span>
                              </div>
                            </div>

                            <p className="text-sm text-[#52555A] mt-3 leading-relaxed">
                              {room.description}
                            </p>

                            {/* Expandable Amenities */}
                            <div className="mt-4">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRoomId(isExpanded ? null : room.id)
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#131517] hover:text-[#8E6D3B] cursor-pointer"
                              >
                                {isExpanded ? (
                                  <>
                                    Hide Suite Specifications
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  </>
                                ) : (
                                  <>
                                    View Amenities &amp; Bed Configuration
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </>
                                )}
                              </button>

                              {isExpanded && (
                                <div className="mt-4 pt-4 border-t border-[#E3E1DA] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#52555A]">
                                  <div>
                                    <span className="block font-medium text-[#131517] mb-1">
                                      Bedding &amp; Layout
                                    </span>
                                    <span>{room.bedType}</span>
                                  </div>
                                  <div>
                                    <span className="block font-medium text-[#131517] mb-1">
                                      Included Privileges
                                    </span>
                                    <ul className="space-y-1">
                                      {room.amenities.map((item) => (
                                        <li key={item}>· {item}</li>
                                      ))}
                                    </ul>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Card Footer */}
                        <div className="px-6 sm:px-8 py-4 bg-[#F7F7F4] border-t border-[#E3E1DA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="text-xs">
                            {!room.isAvailable ? (
                              <span className="font-medium text-[#B91C1C]">
                                Temporarily closed by concierge
                              </span>
                            ) : availableUnits === 0 ? (
                              <span className="font-medium text-[#B91C1C]">
                                Sold out for selected dates
                              </span>
                            ) : (
                              <span className="text-[#15803D] font-medium tabular-nums">
                                {availableUnits} of {room.totalUnits}{' '}
                                {room.totalUnits === 1 ? 'suite' : 'suites'} available
                              </span>
                            )}
                            {room.estimatedTotal && canBook && (
                              <span className="block text-[#52555A] font-mono tabular-nums mt-0.5">
                                {formatINR(room.estimatedTotal)} total for {room.nights}{' '}
                                {room.nights === 1 ? 'night' : 'nights'}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={!canBook}
                            onClick={() => setSelectedRoomForBooking(room)}
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#131517] text-[#F7F7F4] hover:bg-[#2A2D31] disabled:bg-[#D5D2C8] disabled:text-[#52555A] disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {canBook ? (
                              <>
                                Reserve Suite
                                <ArrowRight className="w-3.5 h-3.5" />
                              </>
                            ) : (
                              'Unavailable'
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* THERMAL SANCTUARY & EXPERIENCES SECTION */}
            <section
              id="sanctuary"
              className="border-t border-[#E3E1DA] bg-[#FFFFFF] py-16 sm:py-24"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 aspect-[4/3] lg:aspect-auto overflow-hidden border border-[#E3E1DA]">
                  <LuxuryImage
                    src="/src/assets/images/hotel_spa_dining_1796732086891.jpg"
                    alt="Subterranean limestone thermal pool and colonnade at Aurelia Cliffside"
                    className="w-full h-full lg:h-full object-cover"
                  />
                </div>

                <div className="lg:col-span-6 flex flex-col justify-between py-2">
                  <div>
                    <p className="text-xs font-medium text-[#8E6D3B] mb-2">
                      The Aurelia Sanctuary
                    </p>
                    <h2 className="font-serif text-3xl sm:text-4xl text-[#131517] text-balance mb-4">
                      Restorative Architecture &amp; Coastal Craft
                    </h2>
                    <p className="text-sm text-[#52555A] leading-relaxed mb-8">
                      Every residence stay includes private-hour access to our limestone thermal colonnade, seasonal coastal dining, and tailored maritime excursions arranged by our concierge desk.
                    </p>
                  </div>

                  <div className="divide-y divide-[#E3E1DA] border-y border-[#E3E1DA]">
                    <div className="py-5">
                      <h3 className="font-serif text-xl text-[#131517]">
                        01. Subterranean Thermal Baths
                      </h3>
                      <p className="text-xs text-[#52555A] mt-1 leading-relaxed">
                        Heated mineral slate pools carved beneath vaulted travertine arches, reserved for resident guests from dawn until midnight.
                      </p>
                    </div>
                    <div className="py-5">
                      <h3 className="font-serif text-xl text-[#131517]">
                        02. Cliffside Coastal Table
                      </h3>
                      <p className="text-xs text-[#52555A] mt-1 leading-relaxed">
                        Daily line-caught Tyrrhenian seafood, orchard olive oils, and cellared regional vintages served on the open sea promenade.
                      </p>
                    </div>
                    <div className="py-5">
                      <h3 className="font-serif text-xl text-[#131517]">
                        03. Private Yacht &amp; Chauffeur Transfers
                      </h3>
                      <p className="text-xs text-[#52555A] mt-1 leading-relaxed">
                        Seamless arrival logistics from Naples and Salerno, alongside private wooden Riva day charters along the coastline.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* QUIET ARCHITECTURAL FOOTER */}
      <footer className="border-t border-[#E3E1DA] bg-[#F7F7F4] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-serif text-xl text-[#131517]">Aurelia Cliffside</p>
            <p className="text-xs text-[#52555A] mt-1">
              Via Panoramica 42, Ravello · Amalfi Coast · concierge@aureliacliffside.com
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#52555A]">
            <button
              type="button"
              onClick={() => handleNavigate('storefront', 'suites')}
              className="hover:text-[#131517] cursor-pointer"
            >
              Suites
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('customer')}
              className="hover:text-[#131517] cursor-pointer"
            >
              Guest Portal
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="hover:text-[#131517] cursor-pointer"
            >
              Concierge Admin
            </button>
            <span>© {new Date().getFullYear()} Aurelia Cliffside Hotel</span>
          </div>
        </div>
      </footer>

      {/* MODALS */}
      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          resetToken={resetToken}
          onClose={() => {
            setAuthModalMode(null);
            setResetToken(null);
          }}
          onAuthenticated={(token, user) => {
            setCustomerToken(token);
            setCustomerUser(user);
          }}
        />
      )}

      {selectedRoomForBooking && (
        <BookingModal
          room={selectedRoomForBooking}
          initialCheckIn={checkIn}
          initialCheckOut={checkOut}
          initialGuests={guests}
          customerUser={customerUser}
          customerToken={customerToken}
          onAuthenticated={(token, user) => {
            setCustomerToken(token);
            setCustomerUser(user);
          }}
          onBookingCreated={() => {
            void fetchSuites();
          }}
          onViewMyStays={() => handleNavigate('customer')}
          onClose={() => setSelectedRoomForBooking(null)}
        />
      )}
    </div>
  );
}
