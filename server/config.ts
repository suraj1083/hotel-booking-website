import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const runtimeJwtFallback = crypto.randomBytes(32).toString('hex');

function cleanEnv(value: string | undefined, placeholderPrefix = 'MY_'): string {
  const trimmed = (value || '').trim();
  if (!trimmed || trimmed.startsWith(placeholderPrefix)) return '';
  return trimmed;
}

const rawPort = Number(process.env.PORT || 3000);
const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 3000;

const rawSmtpPort = Number(process.env.SMTP_PORT || 587);
const smtpPort =
  Number.isInteger(rawSmtpPort) && rawSmtpPort > 0 && rawSmtpPort <= 65535
    ? rawSmtpPort
    : 587;

const rawSmtpSecure = (process.env.SMTP_SECURE || '').trim().toLowerCase();
const smtpSecure =
  rawSmtpSecure === 'true'
    ? true
    : rawSmtpSecure === 'false'
      ? false
      : smtpPort === 465;

const smtpUser = cleanEnv(process.env.SMTP_USER);
const smtpPass = cleanEnv(process.env.SMTP_PASS);
const smtpHost = cleanEnv(process.env.SMTP_HOST);
const smtpFrom =
  cleanEnv(process.env.SMTP_FROM) ||
  (smtpUser ? `Aurelia Cliffside Concierge <${smtpUser}>` : '');

export const serverConfig = {
  port,
  nodeEnv: process.env.NODE_ENV || 'development',
  appUrl: cleanEnv(process.env.APP_URL).replace(/\/+$/, ''),
  mongoUri: cleanEnv(process.env.MONGODB_URI),
  jwtSecret: cleanEnv(process.env.JWT_SECRET) || runtimeJwtFallback,
  jwtExpiresIn: '7d' as const,
  adminEmail: cleanEnv(process.env.ADMIN_EMAIL).toLowerCase(),
  adminPasscode: cleanEnv(process.env.ADMIN_PASSCODE),
  smtp: {
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    user: smtpUser,
    pass: smtpPass,
    from: smtpFrom,
  },
};

export function validateEnvironment(): string[] {
  const warnings: string[] = [];

  if (
    serverConfig.mongoUri &&
    !serverConfig.mongoUri.startsWith('mongodb://') &&
    !serverConfig.mongoUri.startsWith('mongodb+srv://')
  ) {
    warnings.push('MONGODB_URI must start with mongodb:// or mongodb+srv://');
  }

  if ((smtpHost || smtpUser || smtpPass) && !(smtpHost && smtpUser && smtpPass)) {
    warnings.push(
      'Incomplete SMTP configuration: set SMTP_HOST, SMTP_USER, and SMTP_PASS together (or leave all blank to keep email disabled).'
    );
  }

  return warnings;
}

