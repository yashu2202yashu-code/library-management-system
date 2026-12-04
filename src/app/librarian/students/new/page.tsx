import { requireLibrarian } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/app-shell';
import { RegisterStudentClient } from '@/components/register-student-client';

export default async function RegisterStudentPage() {
  const ctx = await requireLibrarian();
  const supabase = await createClient();
  const { data: branches } = await supabase
    .from('branches')
    .select('code, name')
    .order('code');

  return (
    <AppShell profile={ctx.profile}>
      <RegisterStudentClient branches={branches ?? []} />
    </AppShell>
  );
}
