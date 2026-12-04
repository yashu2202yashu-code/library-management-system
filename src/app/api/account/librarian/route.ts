import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const updateSelfSchema = z.object({
  full_name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Please enter a valid email address'),
  new_password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72)
    .optional()
    .or(z.literal('')),
});

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, role, email, full_name')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'librarian') {
      return NextResponse.json(
        { error: 'Only librarians can update their own email here.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = updateSelfSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const nextEmail = parsed.data.email.toLowerCase();
    const nextName = parsed.data.full_name;
    const nextPassword = parsed.data.new_password?.trim() || '';

    const admin = createAdminClient();

    if (nextEmail !== profile.email.toLowerCase()) {
      const { data: existing } = await admin
        .from('profiles')
        .select('id')
        .ilike('email', nextEmail)
        .neq('id', user.id)
        .maybeSingle();

      if (existing) {
        return NextResponse.json(
          { error: 'Another account is already using this email.' },
          { status: 409 }
        );
      }
    }

    const authUpdates: {
      email?: string;
      email_confirm?: boolean;
      password?: string;
      user_metadata?: Record<string, unknown>;
    } = {
      user_metadata: { full_name: nextName, role: 'librarian' },
    };

    if (nextEmail !== profile.email.toLowerCase()) {
      authUpdates.email = nextEmail;
      authUpdates.email_confirm = true;
    }

    if (nextPassword.length >= 8) {
      authUpdates.password = nextPassword;
    }

    const { error: authErr } = await admin.auth.admin.updateUserById(
      user.id,
      authUpdates
    );

    if (authErr) {
      return NextResponse.json({ error: authErr.message }, { status: 400 });
    }

    const { error: profileErr } = await admin
      .from('profiles')
      .update({
        email: nextEmail,
        full_name: nextName,
      })
      .eq('id', user.id);

    if (profileErr) {
      return NextResponse.json({ error: profileErr.message }, { status: 400 });
    }

    return NextResponse.json({
      message: 'Librarian credentials updated successfully.',
      email: nextEmail,
      full_name: nextName,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to update librarian account.' },
      { status: 500 }
    );
  }
}
