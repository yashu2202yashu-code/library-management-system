import { notFound } from 'next/navigation';
import { requireLibrarian } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/app-shell';
import { CopyDeskClient } from '@/components/copy-desk-client';

export default async function CopyDeskPage({
  params,
}: {
  params: Promise<{ copyId: string }>;
}) {
  const ctx = await requireLibrarian();
  const { copyId } = await params;
  const decodedCopyId = decodeURIComponent(copyId).toUpperCase();
  const supabase = await createClient();

  const { data: copy } = await supabase
    .from('book_copies')
    .select(
      `
      id, rack, row_no, status, book_id,
      books(
        id, title, author, publish_year, branch_code,
        categories(name)
      )
    `
    )
    .eq('id', decodedCopyId)
    .maybeSingle();

  if (!copy) {
    notFound();
  }

  const book = copy.books as unknown as {
    id: string;
    title: string;
    author: string;
    publish_year: number | null;
    branch_code: string;
    categories: { name: string } | null;
  };

  // Get live total & available counts for this title
  const { data: siblingCopies } = await supabase
    .from('book_copies')
    .select('id, status')
    .eq('book_id', book.id);

  const totalCopies = (siblingCopies ?? []).filter((c) =>
    ['available', 'issued'].includes(c.status)
  ).length;
  const availableCopies = (siblingCopies ?? []).filter(
    (c) => c.status === 'available'
  ).length;

  // Get active borrow record if issued
  const { data: activeBorrow } = await supabase
    .from('loans')
    .select(
      `
      id, issued_on, due_on, renew_count,
      students(
        id, usn, branch_code, year,
        profiles(full_name)
      )
    `
    )
    .eq('copy_id', copy.id)
    .is('returned_on', null)
    .maybeSingle();

  const borrower = activeBorrow
    ? {
        loanId: activeBorrow.id as string,
        issuedOn: activeBorrow.issued_on as string,
        dueOn: activeBorrow.due_on as string,
        renewCount: activeBorrow.renew_count as number,
        usn: (activeBorrow.students as unknown as { usn: string }).usn,
        branchCode: (activeBorrow.students as unknown as { branch_code: string })
          .branch_code,
        year: (activeBorrow.students as unknown as { year: number }).year,
        fullName: (
          activeBorrow.students as unknown as {
            profiles: { full_name: string };
          }
        ).profiles.full_name,
      }
    : null;

  return (
    <AppShell profile={ctx.profile}>
      <CopyDeskClient
        copy={{
          id: copy.id,
          rack: copy.rack,
          row_no: copy.row_no,
          status: copy.status,
        }}
        book={{
          id: book.id,
          title: book.title,
          author: book.author,
          publish_year: book.publish_year,
          branch_code: book.branch_code,
          category: book.categories?.name ?? 'General',
          totalCopies,
          availableCopies,
        }}
        borrower={borrower}
      />
    </AppShell>
  );
}
