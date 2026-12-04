import { requireLibrarian } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { todayIST, calcFine } from '@/lib/library-rules';
import { AppShell } from '@/components/app-shell';
import { IssuesHistoryClient } from '@/components/issues-history-client';

export default async function LibrarianIssuesPage() {
  const ctx = await requireLibrarian();
  const supabase = await createClient();
  const today = todayIST();

  const { data: rows } = await supabase
    .from('loans')
    .select(
      `
      id, copy_id, issued_on, due_on, returned_on, renew_count,
      book_copies(
        book_id,
        books(title, author, branch_code)
      ),
      students(
        usn, branch_code, year,
        profiles(full_name)
      ),
      loan_events(fine_collected)
    `
    )
    .order('issued_on', { ascending: false })
    .limit(300);

  const records = (rows ?? []).map((r) => {
    const bc = r.book_copies as unknown as {
      book_id: string;
      books: { title: string; author: string; branch_code: string } | null;
    } | null;
    const stu = r.students as unknown as {
      usn: string;
      branch_code: string;
      year: number;
      profiles: { full_name: string } | null;
    } | null;
    const events = (r.loan_events ?? []) as { fine_collected: number }[];
    const finePaid = events.reduce((acc, e) => acc + (e.fine_collected || 0), 0);
    const isReturned = r.returned_on !== null;
    const currentFine = isReturned ? 0 : calcFine(r.due_on, today);
    const isOverdue = !isReturned && r.due_on < today;

    return {
      id: r.id as string,
      copyId: r.copy_id as string,
      bookTitle: bc?.books?.title ?? 'Unknown',
      bookId: bc?.book_id ?? '',
      studentName: stu?.profiles?.full_name ?? 'Unknown',
      usn: stu?.usn ?? '',
      branchCode: stu?.branch_code ?? '',
      issuedOn: r.issued_on as string,
      dueOn: r.due_on as string,
      returnedOn: r.returned_on as string | null,
      renewCount: r.renew_count as number,
      currentFine,
      finePaid,
      isOverdue,
    };
  });

  return (
    <AppShell profile={ctx.profile}>
      <IssuesHistoryClient records={records} />
    </AppShell>
  );
}
