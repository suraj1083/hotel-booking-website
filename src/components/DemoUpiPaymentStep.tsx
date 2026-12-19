import { AlertTriangle, CheckCircle2, QrCode, XCircle } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { hotelApi } from '../services/api';
import type { Booking } from '../types/hotel';
import { formatINR } from '../utils/currency';

interface DemoUpiPaymentStepProps {
  booking: Booking;
  demoQrPayload: string;
  authToken: string;
  onSimulationSuccess: (updatedBooking: Booking) => void;
  onSimulationFailure?: (updatedBooking: Booking) => void;
  onCancelCheckout?: () => void;
}

export function DemoUpiPaymentStep({
  booking,
  demoQrPayload,
  authToken,
  onSimulationSuccess,
  onSimulationFailure,
  onCancelCheckout,
}: DemoUpiPaymentStepProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState('');
  const [submitting, setSubmitting] = useState<'success' | 'failed' | null>(null);
  const [error, setError] = useState('');
  const [failedBooking, setFailedBooking] = useState<Booking | null>(
    booking.paymentStatus === 'failed' ? booking : null
  );

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(demoQrPayload, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#131517',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
          setQrError('');
        }
      })
      .catch(() => {
        if (active) {
          setQrError('Unable to generate demo QR preview.');
        }
      });

    return () => {
      active = false;
    };
  }, [demoQrPayload]);

  const activeBooking = failedBooking ?? booking;

  const handleSimulate = async (outcome: 'success' | 'failed') => {
    setError('');
    setSubmitting(outcome);
    try {
      const res = await hotelApi.simulateDemoUpiPayment(authToken, activeBooking.bookingId, outcome);
      if (outcome === 'success') {
        onSimulationSuccess(res.booking);
      } else {
        setFailedBooking(res.booking);
        onSimulationFailure?.(res.booking);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to record simulated demo payment.');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Unmistakable DEMO Banner */}
      <div
        role="note"
        className="px-4 py-3 bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] flex items-start gap-3"
      >
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
        <div className="text-xs leading-relaxed">
          <p className="font-semibold tracking-wide uppercase">DEMO ONLY · NOT A REAL PAYMENT</p>
          <p className="mt-0.5">
            This dummy UPI QR code is strictly for demonstration purposes. No real UPI ID, bank account, or payment gateway is connected, and no real money is collected or transferred.
          </p>
        </div>
      </div>

      <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E3E1DA]">
        <div>
          <p className="text-xs font-medium text-[#8E6D3B] mb-0.5">
            Step 2 of 2 · Simulated UPI QR (Demo Only)
          </p>
          <h3 className="font-serif text-2xl text-[#131517]">Demo QR Payment Screen</h3>
          <p className="text-xs text-[#52555A] font-mono tabular-nums mt-1">
            Reference: {activeBooking.bookingId} · Status: {activeBooking.status}
            {activeBooking.paymentStatus === 'failed' ? ' (DEMO Failed)' : ''}
          </p>
        </div>
        <div className="text-right shrink-0">
          <span className="text-xs text-[#52555A] block">Demo Amount (INR)</span>
          <span className="font-mono text-xl font-medium text-[#131517] tabular-nums">
            {formatINR(activeBooking.totalPrice)}
          </span>
          <span className="block text-[10px] font-medium tracking-wider uppercase text-[#B45309]">
            DEMO ONLY · Not Real
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="px-3.5 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs"
        >
          {error}
        </div>
      )}

      {failedBooking && (
        <div
          role="alert"
          className="px-3.5 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-start gap-2.5"
        >
          <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">DEMO Payment Failure Recorded</p>
            <p className="mt-0.5 text-[#991B1B]">
              Ref <span className="font-mono">{failedBooking.demoTransactionId || 'DEMO'}</span> — Reservation remains Pending Payment in the database. You may retry simulating a successful payment below.
            </p>
          </div>
        </div>
      )}

      {/* Dummy QR Display Frame */}
      <div className="bg-[#F7F7F4] border border-[#E3E1DA] p-5 flex flex-col sm:flex-row items-center gap-5">
        <div className="bg-[#FFFFFF] border border-[#E3E1DA] p-3 shrink-0 text-center">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Dummy demonstration QR code — not a real UPI payment code"
              className="w-40 h-40 block mx-auto"
            />
          ) : (
            <div className="w-40 h-40 flex items-center justify-center bg-[#F7F7F4] text-[#52555A]">
              <QrCode className="w-10 h-10 opacity-40" />
            </div>
          )}
          <span className="block mt-2 text-[10px] font-mono font-semibold uppercase tracking-widest text-[#B45309]">
            DEMO ONLY – NOT REAL
          </span>
          {qrError && <span className="block mt-1 text-[10px] text-[#B91C1C]">{qrError}</span>}
        </div>

        <div className="flex-1 space-y-2.5 text-xs text-[#52555A] w-full">
          <div>
            <span className="block uppercase tracking-wider text-[10px] text-[#8E6D3B] font-medium">
              Booking Reference
            </span>
            <span className="font-mono text-sm font-medium text-[#131517] tabular-nums">
              {activeBooking.bookingId}
            </span>
          </div>
          <div>
            <span className="block uppercase tracking-wider text-[10px] text-[#8E6D3B] font-medium">
              Amount to Simulate (INR)
            </span>
            <span className="font-mono text-sm font-medium text-[#131517] tabular-nums">
              {formatINR(activeBooking.totalPrice)} INR (DEMO)
            </span>
          </div>
          <div>
            <span className="block uppercase tracking-wider text-[10px] text-[#8E6D3B] font-medium">
              Merchant Identifier
            </span>
            <span className="font-mono text-xs text-[#131517]">
              NONE — Dummy QR (plain text only, no real UPI ID or bank link)
            </span>
          </div>
          <p className="pt-1 text-[11px] leading-relaxed">
            Use the simulation controls below to test how Aurelia Cliffside records confirmed or failed demo reservations in MongoDB.
          </p>
        </div>
      </div>

      {/* Simulation Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={submitting !== null}
          onClick={() => void handleSimulate('success')}
          className="py-3 px-4 bg-[#131517] text-[#F7F7F4] text-xs font-medium hover:bg-[#2A2D31] disabled:opacity-50 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          {submitting === 'success'
            ? 'Recording Demo Success...'
            : 'Simulate Successful Payment'}
        </button>

        <button
          type="button"
          disabled={submitting !== null}
          onClick={() => void handleSimulate('failed')}
          className="py-3 px-4 border border-[#FECACA] bg-[#FFFFFF] text-[#B91C1C] text-xs font-medium hover:bg-[#FEF2F2] disabled:opacity-50 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
        >
          <XCircle className="w-4 h-4" />
          {submitting === 'failed'
            ? 'Recording Demo Failure...'
            : 'Simulate Failed Payment'}
        </button>
      </div>

      {onCancelCheckout && (
        <button
          type="button"
          disabled={submitting !== null}
          onClick={onCancelCheckout}
          className="w-full py-2.5 px-4 border border-[#E3E1DA] text-xs font-medium text-[#52555A] hover:text-[#131517] hover:bg-[#F7F7F4] cursor-pointer"
        >
          Save as Pending Demo Reservation
        </button>
      )}
    </div>
  );
}
