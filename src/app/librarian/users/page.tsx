import { requireHeadLibrarian } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { AppShell } from '@/components/app-shell';
import { HeadUsersClient } from '@/components/head-users-client';

export default async function HeadUsersPage() {
  const ctx = await requireHeadLibrarian();
  const admin = createAdminClient();

  const [{ data: users }, { data: branches }] = await Promise.all([
    admin
      .from('profiles')
      .select(
        `
        id, role, is_head_librarian, full_name, email, created_at,
        students(usn, branch_code, year)
      `
      )
      .order('role', { ascending: true })
      .order('created_at', { ascending: false }),
    admin.from('branches').select('code, name').order('code'),
  ]);

  return (
    <AppShell profile={ctx.profile}>
      <HeadUsersClient initialUsers={users ?? []} branches={branches ?? []} />
    </AppShell>
  );
}
