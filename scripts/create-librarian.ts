/**
 * One-time setup script to create or ensure the initial Head Librarian account.
 * Run with: npx tsx scripts/create-librarian.ts
 *
 * Reads HEAD_LIBRARIAN_EMAIL, HEAD_LIBRARIAN_PASSWORD, and HEAD_LIBRARIAN_NAME
 * from environment variables (.env.local).
 */

import { createClient } from '@supabase/supabase-js';
import * as fs from 'node:fs';
import * as path from 'node:path';

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocal();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const email = process.env.HEAD_LIBRARIAN_EMAIL?.trim().toLowerCase();
  const password = process.env.HEAD_LIBRARIAN_PASSWORD;
  const fullName = process.env.HEAD_LIBRARIAN_NAME?.trim() || 'Head Librarian';

  if (!supabaseUrl || !secretKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local');
    process.exit(1);
  }

  if (!email || !password) {
    console.error('Missing HEAD_LIBRARIAN_EMAIL or HEAD_LIBRARIAN_PASSWORD in .env.local');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Check if profile already exists
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id, email, role, is_head_librarian')
    .eq('email', email)
    .maybeSingle();

  if (existingProfile) {
    if (!existingProfile.is_head_librarian || existingProfile.role !== 'librarian') {
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ role: 'librarian', is_head_librarian: true, full_name: fullName })
        .eq('id', existingProfile.id);

      if (updateErr) {
        console.error('Failed to promote existing user to head librarian:', updateErr.message);
        process.exit(1);
      }
      console.log(`Updated existing user ${email} to Head Librarian.`);
    } else {
      console.log(`Head Librarian ${email} already exists.`);
    }
    return;
  }

  // Create auth user
  const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, role: 'librarian' },
  });

  if (authErr || !authData.user) {
    console.error('Failed to create auth user:', authErr?.message);
    process.exit(1);
  }

  const { error: profileErr } = await supabase.from('profiles').insert({
    id: authData.user.id,
    role: 'librarian',
    is_head_librarian: true,
    full_name: fullName,
    email,
  });

  if (profileErr) {
    await supabase.auth.admin.deleteUser(authData.user.id);
    console.error('Failed to insert head librarian profile:', profileErr.message);
    process.exit(1);
  }

  console.log(`Head Librarian created successfully: ${email}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
