import Link from 'next/link';
import { Plus, Library, QrCode } from 'lucide-react';
import { requireLibrarian } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default async function LibrarianBooksPage() {
  const ctx = await requireLibrarian();
  const supabase = await createClient();

  const { data: books } = await supabase
    .from('books')
    .select(
      `
      id,
      title,
      author,
      branch_code,
      publish_year,
      categories(name),
      book_copies(id, status)
    `
    )
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <AppShell profile={ctx.profile}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Books & Stock Management
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Manage titles, physical copies, shelf locations, and printable QR labels.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/librarian/scan">
              <Button variant="outline">
                <QrCode className="h-4 w-4" />
                Scan Copy
              </Button>
            </Link>
            <Link href="/librarian/books/new">
              <Button>
                <Plus className="h-4 w-4" />
                Add Book
              </Button>
            </Link>
          </div>
        </div>

        <Card>
          <CardContent className="p-0">
            {!books || books.length === 0 ? (
              <div className="py-16 text-center">
                <Library className="mx-auto h-10 w-10 text-slate-300 mb-3" />
                <p className="text-sm font-semibold text-slate-800">No books added yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Add your first book to generate title IDs, copy IDs, and QR codes.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Book ID</th>
                      <th className="px-4 py-3">Title & Author</th>
                      <th className="px-4 py-3">Branch / Category</th>
                      <th className="px-4 py-3 text-right">In Library</th>
                      <th className="px-4 py-3 text-right">Borrowed</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {books.map((book) => {
                      const copies = (book.book_copies ?? []) as {
                        id: string;
                        status: string;
                      }[];
                      const available = copies.filter((c) => c.status === 'available').length;
                      const issued = copies.filter((c) => c.status === 'issued').length;
                      const total = copies.length;
                      const categoryName =
                        (book.categories as unknown as { name: string } | null)?.name ??
                        'General';

                      return (
                        <tr key={book.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800">
                            {book.id}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{book.title}</div>
                            <div className="text-xs text-slate-500">{book.author}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <Badge variant="default">{book.branch_code}</Badge>
                              <span className="text-xs text-slate-600">{categoryName}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                            {available}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-amber-700">
                            {issued}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-800">
                            {total}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              href={`/librarian/books/${book.id}`}
                              className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                            >
                              Manage & QR →
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
