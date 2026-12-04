import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

function getOtpSecret(): string {
  const secret = process.env.OTP_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('OTP_SECRET environment variable must be set (at least 16 characters)');
  }
  return secret;
}

export function generateSixDigitOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtp(email: string, code: string): string {
  const secret = getOtpSecret();
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase().trim()}:${code.trim()}`)
    .digest('hex');
}

export interface RegistrationTokenPayload {
  email: string;
  full_name: string;
  usn: string;
  admission_number: string;
  branch_code: string;
  year: number;
  exp: number;
}

export function signRegistrationToken(payload: Omit<RegistrationTokenPayload, 'exp'>): string {
  const secret = getOtpSecret();
  const fullPayload: RegistrationTokenPayload = {
    ...payload,
    exp: Date.now() + 10 * 60 * 1000, // 10 minutes
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyRegistrationToken(token: string): RegistrationTokenPayload | null {
  try {
    const secret = getOtpSecret();
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as RegistrationTokenPayload;

    if (!payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function sendVerificationOtpEmail(
  toEmail: string,
  studentName: string,
  otpCode: string
): Promise<void> {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;

  if (!host || !user || !pass) {
    throw new Error('SMTP configuration is incomplete');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: toEmail,
    subject: 'College Library — Gmail Verification Code',
    text: `Hello ${studentName},\n\nYour 6-digit Gmail verification code for Engineering College Library registration is:\n\n${otpCode}\n\nThis code expires in 10 minutes. Please share this code with the librarian at the desk to complete your email verification.\n\n(Note: This is an email verification OTP, not your admission number.)`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="margin: 0 0 12px; color: #0f172a;">Gmail Verification Code</h2>
        <p style="color: #475569; font-size: 14px; line-height: 1.5;">
          Hello <strong>${studentName}</strong>,
        </p>
        <p style="color: #475569; font-size: 14px; line-height: 1.5;">
          Use the 6-digit verification code below to verify your Gmail address for your Engineering College Library account:
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border-radius: 8px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #0f172a;">
          ${otpCode}
        </div>
        <p style="color: #64748b; font-size: 12px; line-height: 1.5;">
          This code expires in 10 minutes. Please read this code to the librarian at the registration desk.
        </p>
      </div>
    `,
  });
}
