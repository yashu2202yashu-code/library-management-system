import { requireLibrarian } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/app-shell';
import { NewBookClient } from '@/components/new-book-client';

export default async function NewBookPage() {
  const ctx = await requireLibrarian();
  const supabase = await createClient();

  const [{ data: branches }, { data: categories }] = await Promise.all([
    supabase.from('branches').select('code, name').order('code'),
    supabase.from('categories').select('id, name').order('name'),
  ]);

  return (
    <AppShell profile={ctx.profile}>
      <NewBookClient branches={branches ?? []} categories={categories ?? []} />
    </AppShell>
  );
}
