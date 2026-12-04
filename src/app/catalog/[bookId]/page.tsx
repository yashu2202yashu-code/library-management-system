import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export default async function CatalogBookDetailPage({
  params,
}: {
  params: Promise<{ bookId: string }>;
}) {
  const ctx = await requireAuth();
  const { bookId } = await params;
  const supabase = await createClient();

  const { data: book } = await supabase
    .from('books')
    .select(
      'id, title, author, publisher, publish_year, edition, isbn, branch_code, categories(name)'
    )
    .eq('id', bookId)
    .maybeSingle();

  if (!book) {
    notFound();
  }

  const { data: catalogRows } = await supabase.rpc('get_catalog', {
    q: book.id,
    p_branch: null,
    p_category: null,
    p_available: false,
    p_limit: 5,
    p_offset: 0,
  });

  const stats = (catalogRows ?? []).find((r: { id: string }) => r.id === book.id);
  const available = Number(stats?.available ?? 0);
  const total = Number(stats?.total ?? 0);
  const categoryName =
    (book.categories as unknown as { name: string } | null)?.name ?? 'General';

  return (
    <AppShell profile={ctx.profile}>
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center justify-between">
          <Link
            href="/catalog"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Catalog
          </Link>

          {ctx.profile.role === 'librarian' && (
            <Link href={`/librarian/books/${book.id}`}>
              <Button size="sm">Manage Stock & QR Labels</Button>
            </Link>
          )}
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="font-mono text-xs font-semibold text-teal-800 bg-teal-50 px-2.5 py-1 rounded">
                {book.id}
              </span>
              <Badge variant="default">{book.branch_code}</Badge>
              <Badge variant="indigo">{categoryName}</Badge>
            </div>
            <CardTitle className="text-2xl">{book.title}</CardTitle>
            <p className="text-base text-slate-600">by {book.author}</p>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 rounded-xl bg-slate-50 p-4 border border-slate-100">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Available in Library
                </div>
                <div className="text-2xl font-bold text-emerald-600 mt-0.5">
                  {available}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Total Active Copies
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-0.5">
                  {total}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 flex items-center">
                <Badge
                  variant={available > 0 ? 'success' : 'warning'}
                  className="text-xs px-3 py-1"
                >
                  {available > 0
                    ? 'Available to Borrow at Desk'
                    : 'Currently All Copies Borrowed'}
                </Badge>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 text-sm">
              <div>
                <div className="text-xs font-medium text-slate-500">Publisher</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {book.publisher || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Year of Publishing
                </div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {book.publish_year || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">Edition</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {book.edition || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">ISBN</div>
                <div className="font-mono font-medium text-slate-900 mt-0.5">
                  {book.isbn || '—'}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-teal-100 bg-teal-50/50 p-3.5 text-xs text-teal-950">
              <BookOpen className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
              <span>
                To borrow this book, visit the library desk with your student ID.
                Standard borrow period is 15 days.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
