import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/app-shell';
import { CatalogClient } from '@/components/catalog-client';

export default async function CatalogPage() {
  const ctx = await requireAuth();
  const supabase = await createClient();

  const [{ data: branches }, { data: categories }, { data: initialBooks }] =
    await Promise.all([
      supabase.from('branches').select('code, name').order('code'),
      supabase.from('categories').select('id, name').order('name'),
      supabase.rpc('get_catalog', {
        q: null,
        p_branch: null,
        p_category: null,
        p_available: false,
        p_limit: 20,
        p_offset: 0,
      }),
    ]);

  return (
    <AppShell profile={ctx.profile}>
      <CatalogClient
        branches={branches ?? []}
        categories={categories ?? []}
        initialBooks={initialBooks ?? []}
        isLibrarian={ctx.profile.role === 'librarian'}
      />
    </AppShell>
  );
}
