import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import { serverConfig } from '../config.ts';
import { dbRepo } from '../db.ts';
import { signAuthToken } from '../middleware/auth.ts';
import { isPlainString, normalizeEmail } from '../validation.ts';

const router = Router();

function timingSafeSecretMatch(provided: string, expected: string): boolean {
  const hashA = crypto.createHash('sha256').update(provided).digest();
  const hashB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

router.get('/auth-status', async (_req: Request, res: Response) => {
  try {
    if (serverConfig.adminPasscode) {
      res.json({
        envManaged: true,
        requiresSetup: false,
      });
      return;
    }

    const existingAdmin = await dbRepo.findAdminUser();
    res.json({
      envManaged: false,
      requiresSetup: !existingAdmin,
    });
  } catch (error) {
    console.error('Admin auth-status error:', error);
    res.status(500).json({ error: 'Unable to check administrator status.' });
  }
});

router.post('/bootstrap', async (req: Request, res: Response) => {
  try {
    if (serverConfig.adminPasscode) {
      res.status(409).json({
        error: 'Administrator access is already managed via environment configuration.',
      });
      return;
    }

    const existingAdmin = await dbRepo.findAdminUser();
    if (existingAdmin) {
      res.status(409).json({ error: 'An administrator account has already been configured.' });
      return;
    }

    const { name, email, password } = req.body ?? {};
    if (!isPlainString(name, 2, 120)) {
      res.status(400).json({ error: 'Please enter an administrator name.' });
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      res.status(400).json({ error: 'Please provide a valid administrator email.' });
      return;
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
      return;
    }

    const emailTaken = await dbRepo.findUserByEmail(normalizedEmail);
    if (emailTaken) {
      res.status(409).json({ error: 'That email is already registered as a guest account.' });
      return;
    }

    const claimed = await dbRepo.setConfigIfAbsent('admin_claimed', normalizedEmail);
    if (!claimed) {
      res.status(409).json({ error: 'Administrator setup was already completed.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const adminUser = await dbRepo.createUser({
      name: name.trim(),
      email: normalizedEmail,
      phone: '',
      passwordHash,
      role: 'admin',
    });

    const principal = {
      id: adminUser.id,
      email: adminUser.email,
      name: adminUser.name,
      phone: '',
      role: 'admin' as const,
    };
    const token = signAuthToken(principal);

    res.status(201).json({ token, user: principal });
  } catch (error) {
    console.error('Admin bootstrap error:', error);
    res.status(500).json({ error: 'Unable to complete administrator setup.' });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body ?? {};
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail || typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Please enter administrator email and password.' });
      return;
    }

    if (serverConfig.adminPasscode) {
      if (serverConfig.adminEmail && normalizedEmail !== serverConfig.adminEmail) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }

      if (!timingSafeSecretMatch(password, serverConfig.adminPasscode)) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }

      const principal = {
        id: 'env-admin',
        email: serverConfig.adminEmail || normalizedEmail,
        name: 'Aurelia Executive Concierge',
        phone: '',
        role: 'admin' as const,
      };
      const token = signAuthToken(principal);
      res.json({ token, user: principal });
      return;
    }

    const adminUser = await dbRepo.findAdminUser();
    if (!adminUser || adminUser.email !== normalizedEmail) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const valid = await bcrypt.compare(password, adminUser.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const principal = {
      id: adminUser.id,
      email: adminUser.email,
      name: adminUser.name,
      phone: adminUser.phone,
      role: 'admin' as const,
    };
    const token = signAuthToken(principal);
    res.json({ token, user: principal });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ error: 'Unable to authenticate administrator.' });
  }
});

export default router;
