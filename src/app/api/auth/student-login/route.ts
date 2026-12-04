import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { deriveStudentPassword } from '@/lib/student-auth';

const studentLoginSchema = z.object({
  roll_number: z.string().trim().min(1, 'Roll Number is required'),
  email: z.string().trim().email('Please enter a valid email address.'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = studentLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            'Please enter a valid Roll Number and email.',
        },
        { status: 400 }
      );
    }

    const rollNumber = parsed.data.roll_number.trim().toUpperCase();
    const email = parsed.data.email.trim().toLowerCase();

    const admin = createAdminClient();

    // Find student profile matching email (case-insensitive)
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role, is_head_librarian, email')
      .ilike('email', email)
      .eq('role', 'student')
      .maybeSingle();

    if (!profile) {
      return NextResponse.json(
        { error: 'Invalid Roll Number or email. Please check your details.' },
        { status: 401 }
      );
    }

    // Verify matching student record with roll_number (usn, case-insensitive)
    const { data: student } = await admin
      .from('students')
      .select('id, usn')
      .eq('id', profile.id)
      .ilike('usn', rollNumber)
      .maybeSingle();

    if (!student) {
      return NextResponse.json(
        { error: 'Invalid Roll Number or email. Please check your details.' },
        { status: 401 }
      );
    }

    const password = deriveStudentPassword(profile.email);
    const supabase = await createClient();

    let { data: signInData, error: signInErr } =
      await supabase.auth.signInWithPassword({
        email: profile.email,
        password,
      });

    // If the student's auth password doesn't match yet (e.g. legacy account or updated email), sync it
    if (signInErr || !signInData.user) {
      const { error: updateErr } = await admin.auth.admin.updateUserById(
        profile.id,
        {
          password,
          email_confirm: true,
        }
      );

      if (updateErr) {
        return NextResponse.json(
          { error: 'Unable to sign in right now. Please try again.' },
          { status: 500 }
        );
      }

      const retry = await supabase.auth.signInWithPassword({
        email: profile.email,
        password,
      });
      signInData = retry.data;
      signInErr = retry.error;
    }

    if (signInErr || !signInData.user) {
      return NextResponse.json(
        { error: signInErr?.message || 'Unable to sign in right now.' },
        { status: 401 }
      );
    }

    return NextResponse.json({
      role: 'student',
      isHeadLibrarian: false,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to sign in right now. Please try again.' },
      { status: 500 }
    );
  }
}
