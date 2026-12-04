import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const updateUserSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(8).max(72).optional().or(z.literal('')),
  roll_number: z
    .string()
    .trim()
    .min(3, 'Roll Number must be at least 3 characters')
    .max(30, 'Roll Number must be at most 30 characters')
    .optional(),
  usn: z
    .string()
    .trim()
    .min(3, 'Roll Number must be at least 3 characters')
    .max(30, 'Roll Number must be at most 30 characters')
    .optional(),
  branch_code: z.string().trim().min(2, 'Branch is required').optional(),
  year: z.coerce.number().int().min(1).max(4).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: caller } = await supabase
      .from('profiles')
      .select('role, is_head_librarian')
      .eq('id', user.id)
      .single();

    if (!caller || caller.role !== 'librarian' || !caller.is_head_librarian) {
      return NextResponse.json(
        { error: 'Only the Head Librarian can edit user profiles.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid profile data' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: targetProfile } = await admin
      .from('profiles')
      .select('id, role, email')
      .eq('id', id)
      .single();

    if (!targetProfile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const nextEmail = parsed.data.email.toLowerCase();
    const authUpdates: {
      email?: string;
      email_confirm?: boolean;
      password?: string;
      user_metadata?: Record<string, unknown>;
    } = {
      user_metadata: { full_name: parsed.data.full_name, role: targetProfile.role },
    };

    if (nextEmail !== targetProfile.email) {
      authUpdates.email = nextEmail;
      authUpdates.email_confirm = true;
    }

    if (parsed.data.password && parsed.data.password.length >= 8) {
      authUpdates.password = parsed.data.password;
    }

    const { error: authErr } = await admin.auth.admin.updateUserById(id, authUpdates);
    if (authErr) {
      return NextResponse.json({ error: authErr.message }, { status: 400 });
    }

    const { error: profileErr } = await admin
      .from('profiles')
      .update({
        full_name: parsed.data.full_name,
        email: nextEmail,
      })
      .eq('id', id);

    if (profileErr) {
      return NextResponse.json({ error: profileErr.message }, { status: 400 });
    }

    if (targetProfile.role === 'student') {
      const studentUpdates: Record<string, unknown> = {};
      const nextRollNumber = parsed.data.roll_number || parsed.data.usn;
      if (nextRollNumber) studentUpdates.usn = nextRollNumber.toUpperCase();
      if (parsed.data.branch_code) {
        studentUpdates.branch_code = parsed.data.branch_code.toUpperCase();
      }
      if (parsed.data.year) studentUpdates.year = parsed.data.year;

      if (Object.keys(studentUpdates).length > 0) {
        const { error: stuErr } = await admin
          .from('students')
          .update(studentUpdates)
          .eq('id', id);
        if (stuErr) {
          if (stuErr.code === '23505' || stuErr.message.includes('students_usn_key')) {
            return NextResponse.json(
              { error: 'This Roll Number is already assigned to another student.' },
              { status: 409 }
            );
          }
          return NextResponse.json({ error: stuErr.message }, { status: 400 });
        }
      }
    }

    return NextResponse.json({ message: 'Profile updated successfully' });
  } catch {
    return NextResponse.json(
      { error: 'Failed to update user profile' },
      { status: 500 }
    );
  }
}
