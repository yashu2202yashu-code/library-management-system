import { requireLibrarian } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { todayIST, calcFine, diffDays } from '@/lib/library-rules';
import { AppShell } from '@/components/app-shell';
import { LibrarianDashboardClient } from '@/components/librarian-dashboard-client';

export default async function LibrarianDashboardPage() {
  const ctx = await requireLibrarian();
  const supabase = await createClient();
  const today = todayIST();

  const [
    { count: totalTitles },
    { data: allCopies },
    { count: registeredStudents },
    { data: allLoans },
    { data: allEvents },
  ] = await Promise.all([
    supabase.from('books').select('id', { count: 'exact', head: true }),
    supabase
      .from('book_copies')
      .select('id, status, books(branch_code)')
      .in('status', ['available', 'issued']),
    supabase.from('students').select('id', { count: 'exact', head: true }),
    supabase
      .from('loans')
      .select(
        `
        id, copy_id, student_id, issued_on, due_on, returned_on,
        book_copies(books(title)),
        students(usn, profiles(full_name))
      `
      )
      .order('issued_on', { ascending: false }),
    supabase
      .from('loan_events')
      .select(
        `
        id, type, fine_collected, created_at,
        loans(
          copy_id,
          book_copies(books(title)),
          students(usn, profiles(full_name))
        )
      `
      )
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  const copies = allCopies ?? [];
  const totalCopies = copies.length;
  const availableCopies = copies.filter((c) => c.status === 'available').length;
  const issuedCopies = copies.filter((c) => c.status === 'issued').length;

  const loans = allLoans ?? [];
  const activeLoans = loans.filter((l) => l.returned_on === null);
  const overdueLoans = activeLoans.filter((l) => l.due_on < today);
  const uniqueBeneficiaries = new Set(loans.map((l) => l.student_id)).size;

  const events = allEvents ?? [];
  const finesCollected = events.reduce(
    (sum, e) => sum + (Number(e.fine_collected) || 0),
    0
  );
  const finesPending = overdueLoans.reduce(
    (sum, l) => sum + calcFine(l.due_on, today),
    0
  );

  // Branch chart data
  const branchCounts = new Map<string, { branch: string; available: number; borrowed: number }>();
  for (const c of copies) {
    const branch =
      (c.books as unknown as { branch_code: string } | null)?.branch_code ?? 'OTHER';
    const entry = branchCounts.get(branch) ?? { branch, available: 0, borrowed: 0 };
    if (c.status === 'available') entry.available += 1;
    else if (c.status === 'issued') entry.borrowed += 1;
    branchCounts.set(branch, entry);
  }
  const branchChart = Array.from(branchCounts.values()).sort((a, b) =>
    a.branch.localeCompare(b.branch)
  );

  // Issues per month chart data
  const monthCounts = new Map<string, number>();
  for (const l of loans) {
    const ym = (l.issued_on as string).slice(0, 7); // YYYY-MM
    monthCounts.set(ym, (monthCounts.get(ym) ?? 0) + 1);
  }
  const monthlyIssuesChart = Array.from(monthCounts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, count]) => ({ month, issues: count }));

  const overdueRows = overdueLoans.map((l) => ({
    id: l.id as string,
    copyId: l.copy_id as string,
    bookTitle:
      (l.book_copies as unknown as { books: { title: string } | null } | null)?.books
        ?.title ?? 'Unknown',
    studentName:
      (
        l.students as unknown as { profiles: { full_name: string } | null } | null
      )?.profiles?.full_name ?? 'Unknown',
    usn: (l.students as unknown as { usn: string } | null)?.usn ?? '',
    dueOn: l.due_on as string,
    daysOverdue: Math.max(0, diffDays(today, l.due_on)),
    fineDue: calcFine(l.due_on, today),
  }));

  const recentActivity = events.slice(0, 15).map((e) => {
    const ln = e.loans as unknown as {
      copy_id: string;
      book_copies: { books: { title: string } | null } | null;
      students: { usn: string; profiles: { full_name: string } | null } | null;
    } | null;
    return {
      id: e.id as number,
      type: e.type as string,
      fineCollected: e.fine_collected as number,
      createdAt: e.created_at as string,
      copyId: ln?.copy_id ?? '',
      bookTitle: ln?.book_copies?.books?.title ?? '',
      studentName: ln?.students?.profiles?.full_name ?? '',
      usn: ln?.students?.usn ?? '',
    };
  });

  return (
    <AppShell profile={ctx.profile}>
      <LibrarianDashboardClient
        stats={{
          totalTitles: totalTitles ?? 0,
          totalCopies,
          availableCopies,
          issuedCopies,
          overdueCount: overdueLoans.length,
          registeredStudents: registeredStudents ?? 0,
          beneficiaries: uniqueBeneficiaries,
          finesCollected,
          finesPending,
        }}
        branchChart={branchChart}
        monthlyIssuesChart={monthlyIssuesChart}
        overdueRows={overdueRows}
        recentActivity={recentActivity}
      />
    </AppShell>
  );
}
