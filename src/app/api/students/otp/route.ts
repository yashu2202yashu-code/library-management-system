import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateSixDigitOtp, hashOtp, sendVerificationOtpEmail } from '@/lib/otp';

const otpRequestSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(120),
  usn: z.string().trim().min(3, 'USN is required').max(30),
  admission_number: z.string().trim().min(2, 'Admission number is required').max(30),
  email: z.string().trim().email('Valid Gmail address is required'),
  branch_code: z.string().trim().min(2, 'Branch is required'),
  year: z.coerce.number().int().min(1).max(4),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: callerProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (callerProfile?.role !== 'librarian') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = otpRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid student details' },
        { status: 400 }
      );
    }

    const full_name = parsed.data.full_name;
    const usn = parsed.data.usn.toUpperCase();
    const admission_number = parsed.data.admission_number.toUpperCase();
    const email = parsed.data.email.toLowerCase();
    const branch_code = parsed.data.branch_code.toUpperCase();
    const year = parsed.data.year;

    const admin = createAdminClient();

    // Verify branch exists
    const { data: branch } = await admin
      .from('branches')
      .select('code')
      .eq('code', branch_code)
      .maybeSingle();

    if (!branch) {
      return NextResponse.json({ error: 'Invalid branch code' }, { status: 400 });
    }

    // Check email, USN, and admission_number uniqueness
    const { data: existingEmail } = await admin
      .from('profiles')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existingEmail) {
      return NextResponse.json(
        { error: 'This email is already registered.' },
        { status: 409 }
      );
    }

    const { data: existingUsn } = await admin
      .from('students')
      .select('id')
      .ilike('usn', usn)
      .maybeSingle();

    if (existingUsn) {
      return NextResponse.json(
        { error: 'This USN is already registered.' },
        { status: 409 }
      );
    }

    const { data: existingAdm } = await admin
      .from('students')
      .select('id')
      .ilike('admission_number', admission_number)
      .maybeSingle();

    if (existingAdm) {
      return NextResponse.json(
        { error: 'This admission number is already assigned to another student.' },
        { status: 409 }
      );
    }

    // Check 60-second resend cooldown
    const { data: existingOtp } = await admin
      .from('otp_requests')
      .select('last_sent_at')
      .eq('email', email)
      .maybeSingle();

    if (existingOtp?.last_sent_at) {
      const secondsSinceLast =
        (Date.now() - new Date(existingOtp.last_sent_at).getTime()) / 1000;
      if (secondsSinceLast < 60) {
        const waitSec = Math.ceil(60 - secondsSinceLast);
        return NextResponse.json(
          { error: `Please wait ${waitSec}s before resending the verification code.` },
          { status: 429 }
        );
      }
    }

    const otpCode = generateSixDigitOtp();
    const codeHash = hashOtp(email, otpCode);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error: upsertErr } = await admin.from('otp_requests').upsert(
      {
        email,
        usn,
        payload: { full_name, usn, admission_number, branch_code, year },
        code_hash: codeHash,
        attempts: 0,
        expires_at: expiresAt,
        last_sent_at: new Date().toISOString(),
      },
      { onConflict: 'email' }
    );

    if (upsertErr) {
      return NextResponse.json(
        { error: 'Failed to store OTP request' },
        { status: 500 }
      );
    }

    await sendVerificationOtpEmail(email, full_name, otpCode);

    return NextResponse.json({
      message: `6-digit verification code sent to ${email}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send verification code';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
