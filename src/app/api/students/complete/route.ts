import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyRegistrationToken } from '@/lib/otp';

const completeSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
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
    const parsed = completeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration payload' },
        { status: 400 }
      );
    }

    const payload = verifyRegistrationToken(parsed.data.token);
    if (!payload) {
      return NextResponse.json(
        { error: 'Verification session expired. Please verify Gmail again.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Create auth user
    const { data: authData, error: authErr } = await admin.auth.admin.createUser({
      email: payload.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        full_name: payload.full_name,
        role: 'student',
      },
    });

    if (authErr || !authData.user) {
      return NextResponse.json(
        { error: authErr?.message || 'Failed to create student auth account' },
        { status: 400 }
      );
    }

    const newUserId = authData.user.id;

    // Insert profile
    const { error: profileErr } = await admin.from('profiles').insert({
      id: newUserId,
      role: 'student',
      is_head_librarian: false,
      full_name: payload.full_name,
      email: payload.email,
    });

    if (profileErr) {
      await admin.auth.admin.deleteUser(newUserId);
      return NextResponse.json(
        { error: `Failed to create profile: ${profileErr.message}` },
        { status: 500 }
      );
    }

    // Insert student record
    const { error: studentErr } = await admin.from('students').insert({
      id: newUserId,
      usn: payload.usn,
      admission_number: payload.admission_number,
      branch_code: payload.branch_code,
      year: payload.year,
    });

    if (studentErr) {
      await admin.auth.admin.deleteUser(newUserId);
      return NextResponse.json(
        { error: `Failed to create student record: ${studentErr.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Student registered successfully',
      student: {
        id: newUserId,
        full_name: payload.full_name,
        email: payload.email,
        usn: payload.usn,
        admission_number: payload.admission_number,
        branch_code: payload.branch_code,
        year: payload.year,
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to complete student registration' },
      { status: 500 }
    );
  }
}
