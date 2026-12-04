import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hashOtp, signRegistrationToken } from '@/lib/otp';

const verifySchema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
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
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid verification code' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const code = parsed.data.code;
    const admin = createAdminClient();

    const { data: otpReq } = await admin
      .from('otp_requests')
      .select('*')
      .eq('email', email)
      .maybeSingle();

    if (!otpReq) {
      return NextResponse.json(
        { error: 'No pending verification request for this email.' },
        { status: 404 }
      );
    }

    if (new Date(otpReq.expires_at).getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'Verification code has expired. Please resend a new code.' },
        { status: 400 }
      );
    }

    if (otpReq.attempts >= 5) {
      return NextResponse.json(
        { error: 'Maximum verification attempts exceeded. Please resend a new code.' },
        { status: 429 }
      );
    }

    const expectedHash = hashOtp(email, code);
    if (otpReq.code_hash !== expectedHash) {
      await admin
        .from('otp_requests')
        .update({ attempts: otpReq.attempts + 1 })
        .eq('email', email);

      const remaining = Math.max(0, 4 - otpReq.attempts);
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Incorrect code. ${remaining} attempt(s) remaining.`
              : 'Incorrect code. Maximum attempts reached; please resend.',
        },
        { status: 400 }
      );
    }

    const payload = otpReq.payload as {
      full_name: string;
      usn: string;
      admission_number: string;
      branch_code: string;
      year: number;
    };

    const token = signRegistrationToken({
      email,
      full_name: payload.full_name,
      usn: payload.usn,
      admission_number: payload.admission_number,
      branch_code: payload.branch_code,
      year: payload.year,
    });

    await admin.from('otp_requests').delete().eq('email', email);

    return NextResponse.json({ token });
  } catch {
    return NextResponse.json(
      { error: 'Failed to verify code' },
      { status: 500 }
    );
  }
}
