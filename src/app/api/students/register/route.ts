import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { deriveStudentPassword } from '@/lib/student-auth';

const registerStudentSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(120),
  roll_number: z.string().trim().min(3, 'Roll Number is required').max(30),
  email: z.string().trim().email('Valid email address is required'),
  branch_code: z.string().trim().min(2, 'Branch is required'),
  year: z.coerce
    .number()
    .int()
    .min(1, 'Year must be between 1 and 4')
    .max(4, 'Year must be between 1 and 4'),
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
    const parsed = registerStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid student details' },
        { status: 400 }
      );
    }

    const full_name = parsed.data.full_name;
    const usn = parsed.data.roll_number.toUpperCase();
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

    // Check email uniqueness
    const { data: existingEmail } = await admin
      .from('profiles')
      .select('id')
      .ilike('email', email)
      .maybeSingle();

    if (existingEmail) {
      return NextResponse.json(
        { error: 'This email is already registered.' },
        { status: 409 }
      );
    }

    // Check Roll Number (usn) uniqueness
    const { data: existingRoll } = await admin
      .from('students')
      .select('id')
      .ilike('usn', usn)
      .maybeSingle();

    if (existingRoll) {
      return NextResponse.json(
        { error: 'This Roll Number is already registered.' },
        { status: 409 }
      );
    }

    const password = deriveStudentPassword(email);

    // Create auth user
    const { data: authData, error: authErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name,
        role: 'student',
      },
    });

    if (authErr || !authData.user) {
      return NextResponse.json(
        { error: authErr?.message || 'Failed to create student account' },
        { status: 400 }
      );
    }

    const newUserId = authData.user.id;

    // Insert profile
    const { error: profileErr } = await admin.from('profiles').insert({
      id: newUserId,
      role: 'student',
      is_head_librarian: false,
      full_name,
      email,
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
      usn,
      branch_code,
      year,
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
        full_name,
        email,
        roll_number: usn,
        usn,
        branch_code,
        year,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to register student';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
