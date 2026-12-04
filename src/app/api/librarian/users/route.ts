import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const createLibrarianSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

async function verifyHeadLibrarian() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Unauthorized', status: 401 as const };

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, is_head_librarian')
    .eq('id', user.id)
    .single();

  if (!profile || profile.role !== 'librarian' || !profile.is_head_librarian) {
    return {
      error: 'Only the Head Librarian can manage librarians and user profiles.',
      status: 403 as const,
    };
  }

  return { user, profile };
}

export async function GET() {
  const check = await verifyHeadLibrarian();
  if ('error' in check) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const admin = createAdminClient();
  const { data: profiles, error } = await admin
    .from('profiles')
    .select(
      `
      id,
      role,
      is_head_librarian,
      full_name,
      email,
      created_at,
      students (
        usn,
        branch_code,
        year
      )
    `
    )
    .order('role', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ users: profiles ?? [] });
}

export async function POST(request: Request) {
  const check = await verifyHeadLibrarian();
  if ('error' in check) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  try {
    const body = await request.json();
    const parsed = createLibrarianSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid details' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const full_name = parsed.data.full_name;
    const password = parsed.data.password;

    const admin = createAdminClient();

    const { data: existing } = await admin
      .from('profiles')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const { data: authData, error: authErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name, role: 'librarian' },
    });

    if (authErr || !authData.user) {
      return NextResponse.json(
        { error: authErr?.message || 'Failed to create co-librarian account' },
        { status: 400 }
      );
    }

    const { error: profileErr } = await admin.from('profiles').insert({
      id: authData.user.id,
      role: 'librarian',
      is_head_librarian: false,
      full_name,
      email,
    });

    if (profileErr) {
      await admin.auth.admin.deleteUser(authData.user.id);
      return NextResponse.json(
        { error: `Failed to create librarian profile: ${profileErr.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Co-librarian added successfully',
      user: {
        id: authData.user.id,
        full_name,
        email,
        role: 'librarian',
        is_head_librarian: false,
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to create co-librarian' },
      { status: 500 }
    );
  }
}
