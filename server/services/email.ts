import nodemailer, { type Transporter } from 'nodemailer';
import { serverConfig } from '../config.ts';
import type { IBooking } from '../models.ts';

let cachedTransporter: Transporter | null = null;
let transporterMode: 'smtp' | 'unconfigured' = 'unconfigured';
let smtpVerified = false;

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTransporter(): {
  transporter: Transporter | null;
  mode: 'smtp' | 'unconfigured';
} {
  if (!isSmtpConfigured()) {
    return { transporter: null, mode: 'unconfigured' };
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: serverConfig.smtp.host,
      port: serverConfig.smtp.port,
      secure: serverConfig.smtp.secure,
      auth: {
        user: serverConfig.smtp.user,
        pass: serverConfig.smtp.pass,
      },
    });
    transporterMode = 'smtp';
  }

  return { transporter: cachedTransporter, mode: transporterMode };
}

export async function verifySmtpConnection(): Promise<boolean> {
  if (!isSmtpConfigured()) {
    smtpVerified = false;
    console.log(
      'SMTP email is not configured (optional). Running without outbound emails until SMTP_HOST, SMTP_USER, and SMTP_PASS are set.'
    );
    return false;
  }
  try {
    const { transporter } = getTransporter();
    if (!transporter) {
      smtpVerified = false;
      return false;
    }
    await transporter.verify();
    smtpVerified = true;
    console.log(`Nodemailer SMTP verified (${serverConfig.smtp.host}:${serverConfig.smtp.port}).`);
    return true;
  } catch (err) {
    smtpVerified = false;
    console.warn(
      'Nodemailer SMTP verification failed. Outbound email will be skipped until SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS are corrected:',
      err instanceof Error ? err.message : err
    );
    return false;
  }
}

export function isSmtpConfigured(): boolean {
  return Boolean(serverConfig.smtp.host && serverConfig.smtp.user && serverConfig.smtp.pass);
}

export function isSmtpVerified(): boolean {
  return smtpVerified;
}

export const emailService = {
  async sendBookingConfirmationReceipt(booking: IBooking): Promise<{
    sent: boolean;
    mode: 'smtp' | 'unconfigured';
  }> {
    const { transporter, mode } = getTransporter();
    if (!transporter) {
      return { sent: false, mode: 'unconfigured' };
    }

    const safeName = escapeHtml(booking.guestName);
    const safeRoom = escapeHtml(booking.roomName);
    const safeCategory = escapeHtml(booking.roomCategory);
    const safeBookingId = escapeHtml(booking.bookingId);
    const safeNotes = booking.specialRequests ? escapeHtml(booking.specialRequests) : 'None';
    const safePaymentRef = booking.demoTransactionId
      ? escapeHtml(booking.demoTransactionId)
      : 'DEMO-UPI';

    const subject = `DEMO Reservation Confirmed · ${booking.bookingId} — Aurelia Cliffside`;

    const text = [
      `AURELIA CLIFFSIDE — DEMO RESERVATION RECEIPT (NOT REAL)`,
      ``,
      `Dear ${booking.guestName},`,
      `This is a simulated DEMO UPI confirmation. No real money was collected.`,
      ``,
      `Booking Reference: ${booking.bookingId} (DEMO)`,
      `Suite: ${booking.roomName} (${booking.roomCategory})`,
      `Check-In: ${booking.checkIn} (from 15:00)`,
      `Check-Out: ${booking.checkOut} (until 12:00)`,
      `Duration: ${booking.nights} ${booking.nights === 1 ? 'night' : 'nights'}`,
      `Guests: ${booking.guestsCount}`,
      `Nightly Rate: ₹${booking.pricePerNight.toLocaleString('en-IN')} INR`,
      `Simulated Total (DEMO): ₹${booking.amountPaid.toLocaleString('en-IN')} INR`,
      `DEMO Transaction Reference: ${booking.demoTransactionId || 'DEMO-UPI'}`,
      `Special Requests: ${booking.specialRequests || 'None'}`,
      ``,
      `Via Panoramica 42, Ravello · Amalfi Coast`,
      `Concierge: concierge@aureliacliffside.com`,
    ].join('\n');

    const html = `
      <!doctype html>
      <html>
        <body style="margin:0;padding:32px 16px;background-color:#F7F7F4;font-family:Georgia,'Times New Roman',serif;color:#131517;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E3E1DA;">
            <tr>
              <td style="padding:32px 32px 24px;border-bottom:1px solid #E3E1DA;">
                <p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#B45309;">DEMO ONLY · NOT A REAL PAYMENT</p>
                <h1 style="margin:0;font-size:28px;font-weight:400;color:#131517;">Demo Reservation Confirmation</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#52555A;">
                <p style="margin:0 0 16px;color:#131517;">Dear ${safeName},</p>
                <p style="margin:0 0 24px;">Your simulated DEMO UPI reservation has been recorded. No real money was collected or transferred.</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F7F4;border:1px solid #E3E1DA;margin-bottom:24px;">
                  <tr>
                    <td style="padding:16px 20px;border-bottom:1px solid #E3E1DA;">
                      <span style="display:block;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#52555A;">Unique Booking ID (DEMO)</span>
                      <strong style="font-family:'Courier New',monospace;font-size:18px;color:#131517;">${safeBookingId}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:16px 20px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="4" style="font-size:13px;color:#131517;">
                        <tr><td style="color:#52555A;">Suite Reserved</td><td align="right"><strong>${safeRoom}</strong> (${safeCategory})</td></tr>
                        <tr><td style="color:#52555A;">Check-In</td><td align="right">${escapeHtml(booking.checkIn)}</td></tr>
                        <tr><td style="color:#52555A;">Check-Out</td><td align="right">${escapeHtml(booking.checkOut)}</td></tr>
                        <tr><td style="color:#52555A;">Duration</td><td align="right">${booking.nights} ${booking.nights === 1 ? 'night' : 'nights'} · ${booking.guestsCount} ${booking.guestsCount === 1 ? 'guest' : 'guests'}</td></tr>
                        <tr><td style="color:#52555A;">Simulated Total (INR)</td><td align="right"><strong>₹${booking.amountPaid.toLocaleString('en-IN')} (DEMO)</strong></td></tr>
                        <tr><td style="color:#52555A;">DEMO Reference</td><td align="right" style="font-family:'Courier New',monospace;font-size:12px;">${safePaymentRef}</td></tr>
                        <tr><td style="color:#52555A;">Arrival Notes</td><td align="right">${safeNotes}</td></tr>
                      </table>
                    </td>
                  </tr>
                </table>
                <p style="margin:0;font-size:12px;color:#52555A;">Demonstration receipt only — no real payment gateway was used.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background-color:#F7F7F4;border-top:1px solid #E3E1DA;font-family:Arial,sans-serif;font-size:12px;color:#52555A;">
                Aurelia Cliffside Hotel &amp; Residences · concierge@aureliacliffside.com
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;

    try {
      await transporter.sendMail({
        from: serverConfig.smtp.from,
        to: booking.guestEmail,
        subject,
        text,
        html,
      });
      return { sent: true, mode };
    } catch (error) {
      console.error('Failed to send booking confirmation email:', error);
      return { sent: false, mode };
    }
  },

  async sendPasswordResetEmail(input: {
    toEmail: string;
    guestName: string;
    resetUrl: string;
  }): Promise<{ sent: boolean; mode: 'smtp' | 'unconfigured' }> {
    const { transporter, mode } = getTransporter();
    if (!transporter) {
      return { sent: false, mode: 'unconfigured' };
    }

    const safeName = escapeHtml(input.guestName);
    const safeUrl = escapeHtml(input.resetUrl);
    const subject = 'Password Reset Request — Aurelia Cliffside';

    const text = [
      `Dear ${input.guestName},`,
      ``,
      `We received a request to reset the password for your Aurelia Cliffside Guest Registry account.`,
      `Use the secure link below within 30 minutes to choose a new password:`,
      ``,
      input.resetUrl,
      ``,
      `If you did not request a password reset, you may safely disregard this message.`,
    ].join('\n');

    const html = `
      <!doctype html>
      <html>
        <body style="margin:0;padding:32px 16px;background-color:#F7F7F4;font-family:Georgia,'Times New Roman',serif;color:#131517;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E3E1DA;">
            <tr>
              <td style="padding:32px 32px 24px;border-bottom:1px solid #E3E1DA;">
                <p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8E6D3B;">Aurelia Guest Registry</p>
                <h1 style="margin:0;font-size:26px;font-weight:400;color:#131517;">Reset Your Password</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#52555A;">
                <p style="margin:0 0 16px;color:#131517;">Dear ${safeName},</p>
                <p style="margin:0 0 24px;">We received a request to reset the password for your Aurelia Cliffside guest account. This link expires in 30 minutes and can only be used once.</p>
                <p style="margin:0 0 24px;">
                  <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background-color:#131517;color:#F7F7F4;text-decoration:none;font-size:13px;font-weight:600;">Set New Password</a>
                </p>
                <p style="margin:0;font-size:12px;color:#52555A;">If you did not request this change, please ignore this email. Your current password remains active.</p>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;

    try {
      await transporter.sendMail({
        from: serverConfig.smtp.from,
        to: input.toEmail,
        subject,
        text,
        html,
      });
      return { sent: true, mode };
    } catch (error) {
      console.error('Failed to send password reset email:', error);
      return { sent: false, mode };
    }
  },
};
