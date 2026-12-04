import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please enter a valid email and password.' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const password = parsed.data.password;

    // Auto-provision the initial Head Librarian if logging in with the configured secret credentials
    const headEmail = process.env.HEAD_LIBRARIAN_EMAIL?.trim().toLowerCase();
    const headPass = process.env.HEAD_LIBRARIAN_PASSWORD;
    const headName = process.env.HEAD_LIBRARIAN_NAME?.trim() || 'Head Librarian';

    if (headEmail && headPass && email === headEmail && password === headPass) {
      const admin = createAdminClient();
      const { data: existing } = await admin
        .from('profiles')
        .select('id, is_head_librarian')
        .eq('email', headEmail)
        .maybeSingle();

      if (!existing) {
        const { data: created, error: createErr } =
          await admin.auth.admin.createUser({
            email: headEmail,
            password: headPass,
            email_confirm: true,
            user_metadata: { full_name: headName, role: 'librarian' },
          });

        if (!createErr && created.user) {
          await admin.from('profiles').insert({
            id: created.user.id,
            role: 'librarian',
            is_head_librarian: true,
            full_name: headName,
            email: headEmail,
          });
        }
      }
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_head_librarian')
      .eq('id', data.user.id)
      .single();

    if (!profile) {
      return NextResponse.json(
        { error: 'Account profile not found. Contact the librarian.' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      role: profile.role,
      isHeadLibrarian: profile.is_head_librarian,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to sign in right now. Please try again.' },
      { status: 500 }
    );
  }
}
