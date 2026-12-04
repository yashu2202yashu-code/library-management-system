import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { requireLibrarian } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/app-shell';
import { BookStockClient } from '@/components/book-stock-client';

export default async function LibrarianBookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireLibrarian();
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: book }, { data: branches }, { data: categories }] = await Promise.all([
    supabase
      .from('books')
      .select(
        `
        id, title, author, publisher, publish_year, edition, isbn, branch_code, category_id,
        categories(name)
      `
      )
      .eq('id', id)
      .maybeSingle(),
    supabase.from('branches').select('code, name').order('code'),
    supabase.from('categories').select('id, name').order('name'),
  ]);

  if (!book) {
    notFound();
  }

  const { data: copies } = await supabase
    .from('book_copies')
    .select(
      `
      id, rack, row_no, status,
      loans(
        id, issued_on, due_on, returned_on,
        students(
          usn,
          profiles(full_name)
        )
      )
    `
    )
    .eq('book_id', book.id)
    .order('id');

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(
    /\/$/,
    ''
  );

  const copiesWithQr = await Promise.all(
    (copies ?? []).map(async (copy) => {
      const qrDataUrl = await QRCode.toDataURL(
        `${appUrl}/librarian/copy/${copy.id}`,
        { width: 220, margin: 1 }
      );
      const activeLoan = Array.isArray(copy.loans)
        ? copy.loans.find((l: { returned_on: string | null }) => l.returned_on === null)
        : null;
      return {
        id: copy.id as string,
        rack: copy.rack as string,
        row_no: copy.row_no as string,
        status: copy.status as string,
        qrDataUrl,
        activeBorrow: activeLoan
          ? {
              due_on: activeLoan.due_on as string,
              usn: (activeLoan.students as unknown as { usn: string } | null)?.usn ?? '',
              student_name:
                (
                  activeLoan.students as unknown as {
                    profiles: { full_name: string } | null;
                  } | null
                )?.profiles?.full_name ?? '',
            }
          : null,
      };
    })
  );

  return (
    <AppShell profile={ctx.profile}>
      <BookStockClient
        book={book}
        branches={branches ?? []}
        categories={categories ?? []}
        copies={copiesWithQr}
      />
    </AppShell>
  );
}
