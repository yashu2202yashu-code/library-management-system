import crypto from 'node:crypto';

/**
 * Derives a deterministic server-side password for passwordless student auth
 * using HMAC-SHA256 of the normalized identifier (email) with OTP_SECRET or SUPABASE_SECRET_KEY.
 */
export function deriveStudentPassword(email: string): string {
  const secret = process.env.OTP_SECRET || process.env.SUPABASE_SECRET_KEY;
  if (!secret) {
    throw new Error('Server secret (OTP_SECRET or SUPABASE_SECRET_KEY) is not configured');
  }

  return crypto
    .createHmac('sha256', secret)
    .update(`student-login:${email.trim().toLowerCase()}`)
    .digest('base64url');
}
