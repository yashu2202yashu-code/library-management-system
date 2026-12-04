import { requireAuth } from '@/lib/auth';
import { AppShell } from '@/components/app-shell';
import { AccountClient } from '@/components/account-client';

export default async function AccountPage() {
  const ctx = await requireAuth();

  return (
    <AppShell profile={ctx.profile}>
      <AccountClient profile={ctx.profile} student={ctx.student} />
    </AppShell>
  );
}
