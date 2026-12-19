import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AppView, User } from '../types/hotel';

interface NavbarProps {
  activeView: AppView;
  customerUser: User | null;
  adminUser: User | null;
  onNavigate: (view: AppView, sectionId?: string) => void;
  onPrimaryAction: () => void;
}

export function Navbar({
  activeView,
  customerUser,
  adminUser,
  onNavigate,
  onPrimaryAction,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryLabel =
    activeView !== 'storefront'
      ? 'Return to Hotel'
      : customerUser
        ? 'My Stays'
        : 'Sign In';

  const handleLinkClick = (view: AppView, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F7F7F4]/95 backdrop-blur-md border-b border-[#E3E1DA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick('storefront', 'top')}
          className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#131517] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E6D3B]"
        >
          Aurelia Cliffside
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52555A]">
          <button
            type="button"
            onClick={() => handleLinkClick('storefront', 'suites')}
            className="hover:text-[#131517] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Suites
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('storefront', 'sanctuary')}
            className="hover:text-[#131517] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sanctuary
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('customer')}
            className={`hover:text-[#131517] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'customer' ? 'text-[#131517] underline' : ''
            }`}
          >
            Guest Portal
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('admin')}
            className={`hover:text-[#131517] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'admin' ? 'text-[#131517] underline' : ''
            }`}
          >
            {adminUser ? 'Concierge Admin' : 'Admin'}
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onPrimaryAction();
            }}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-xs font-medium tracking-wide bg-[#131517] text-[#F7F7F4] hover:bg-[#2A2D31] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E6D3B]"
          >
            {primaryLabel}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#131517] hover:bg-[#EAE8E1] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E3E1DA] bg-[#F7F7F4] px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleLinkClick('storefront', 'suites')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#131517] hover:bg-[#EAE8E1]"
          >
            Suites
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('storefront', 'sanctuary')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#131517] hover:bg-[#EAE8E1]"
          >
            Sanctuary
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('customer')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#131517] hover:bg-[#EAE8E1]"
          >
            Guest Portal
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('admin')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#131517] hover:bg-[#EAE8E1]"
          >
            {adminUser ? 'Concierge Admin' : 'Admin'}
          </button>
          <div className="pt-2 border-t border-[#E3E1DA]">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onPrimaryAction();
              }}
              className="w-full py-3 px-4 text-xs font-medium bg-[#131517] text-[#F7F7F4] text-center"
            >
              {primaryLabel}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
