import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import { serverConfig } from '../config.ts';
import { dbRepo } from '../db.ts';
import {
  requireAuth,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { emailService, isSmtpConfigured } from '../services/email.ts';
import { isPlainString, normalizeEmail, sanitizePhone } from '../validation.ts';

const router = Router();

function resolveAppBaseUrl(req: Request): string {
  if (serverConfig.appUrl && !serverConfig.appUrl.includes('MY_APP_URL')) {
    return serverConfig.appUrl;
  }
  const forwardedProto = req.get('x-forwarded-proto');
  const proto = forwardedProto === 'https' || req.secure ? 'https' : 'http';
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

router.post('/register', async (req, res: Response) => {
  try {
    const { name, email, phone, password } = req.body ?? {};

    if (!isPlainString(name, 2, 120)) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const existing = await dbRepo.findUserByEmail(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await dbRepo.createUser({
      name: name.trim(),
      email: normalizedEmail,
      phone: sanitizePhone(phone),
      passwordHash,
      role: 'customer',
    });

    const principal = {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
    };
    const token = signAuthToken(principal);

    res.status(201).json({ token, user: principal });
  } catch (error) {
    console.error('Customer registration error:', error);
    res.status(500).json({ error: 'Unable to complete registration right now.' });
  }
});

router.post('/login', async (req, res: Response) => {
  try {
    const { email, password } = req.body ?? {};

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail || typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Please enter both email and password.' });
      return;
    }

    const user = await dbRepo.findUserByEmail(normalizedEmail);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const principal = {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
    };
    const token = signAuthToken(principal);

    res.json({ token, user: principal });
  } catch (error) {
    console.error('Customer login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    if (!isSmtpConfigured()) {
      res.status(503).json({
        error:
          'Password reset emails are unavailable because SMTP email delivery is not configured on this server. Please contact the hotel concierge for assistance.',
      });
      return;
    }

    const normalizedEmail = normalizeEmail(req.body?.email);
    if (!normalizedEmail) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const genericSuccess = {
      message:
        'If an account exists for that email address, a password reset link has been sent.',
    };

    const user = await dbRepo.findUserByEmail(normalizedEmail);
    if (!user || user.role !== 'customer') {
      res.json(genericSuccess);
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await dbRepo.setUserResetToken(user.email, tokenHash, expiresAt);

    const baseUrl = resolveAppBaseUrl(req);
    const resetUrl = `${baseUrl}/?resetToken=${encodeURIComponent(rawToken)}`;

    await emailService.sendPasswordResetEmail({
      toEmail: user.email,
      guestName: user.name,
      resetUrl,
    });

    res.json(genericSuccess);
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body ?? {};
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token.trim())) {
      res.status(400).json({ error: 'Invalid or expired password reset link.' });
      return;
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }

    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const user = await dbRepo.findUserByResetTokenHash(tokenHash);
    if (!user) {
      res.status(400).json({ error: 'This password reset link is invalid or has expired.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await dbRepo.updateUserPasswordAndClearReset(user.id, passwordHash);

    res.json({
      message: 'Your password has been updated. You can now sign in with your new password.',
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Unable to reset password right now.' });
  }
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

export default router;
