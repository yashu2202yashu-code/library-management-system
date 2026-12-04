import Link from 'next/link';
import { BookOpen, Clock, AlertTriangle, CheckCircle2, Library } from 'lucide-react';
import { requireStudent } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { formatDateIST } from '@/lib/library-rules';
import { AppShell } from '@/components/app-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface BorrowedBookRow {
  loan_id: string;
  copy_id: string;
  book_id: string;
  title: string;
  author: string;
  branch_code: string;
  issued_on: string;
  due_on: string;
  returned_on: string | null;
  renew_count: number;
  current_fine: number;
  fine_paid: number;
  days_overdue: number;
  days_left: number;
}

export default async function StudentDashboardPage() {
  const ctx = await requireStudent();
  const supabase = await createClient();

  const { data: rows } = await supabase.rpc('get_my_borrowed_books');
  const allBorrows = (rows ?? []) as BorrowedBookRow[];

  const activeBorrows = allBorrows.filter((b) => b.returned_on === null);
  const pastBorrows = allBorrows.filter((b) => b.returned_on !== null);
  const overdueCount = activeBorrows.filter((b) => b.days_overdue > 0).length;
  const totalCurrentFine = activeBorrows.reduce(
    (sum, b) => sum + Number(b.current_fine || 0),
    0
  );

  return (
    <AppShell profile={ctx.profile}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome, {ctx.profile.full_name}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {ctx.student ? (
                <span className="font-mono">
                  Roll No: {ctx.student.usn} • {ctx.student.branch_code} Year {ctx.student.year}
                </span>
              ) : (
                'Student Library Portal'
              )}
            </p>
          </div>
          <Link href="/catalog">
            <Button>
              <Library className="h-4 w-4" />
              Browse Book Catalog
            </Button>
          </Link>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Currently Borrowed</span>
                <BookOpen className="h-4 w-4 text-teal-700" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2">
                {activeBorrows.length}{' '}
                <span className="text-sm font-normal text-slate-400">/ 3 max</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Overdue Books</span>
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              <div
                className={`text-2xl font-bold mt-2 ${
                  overdueCount > 0 ? 'text-rose-600' : 'text-emerald-600'
                }`}
              >
                {overdueCount}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Current Fine Due</span>
                <AlertTriangle className="h-4 w-4 text-rose-500" />
              </div>
              <div
                className={`text-2xl font-bold mt-2 ${
                  totalCurrentFine > 0 ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                Rs {totalCurrentFine}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Returned History</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2">
                {pastBorrows.length}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Currently Borrowed Books */}
        <Card>
          <CardHeader>
            <CardTitle>Currently Borrowed Books</CardTitle>
            <CardDescription>
              Books you currently hold, their due dates, and any accrued fine (Rs 1/day after due date).
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {activeBorrows.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                You have no books borrowed right now.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-y border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Book &amp; Copy ID</th>
                      <th className="px-4 py-3">Issued On</th>
                      <th className="px-4 py-3">Due Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Current Fine</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeBorrows.map((b) => (
                      <tr key={b.loan_id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <Link
                            href={`/catalog/${b.book_id}`}
                            className="font-semibold text-slate-900 hover:text-teal-800"
                          >
                            {b.title}
                          </Link>
                          <div className="text-xs text-slate-500">
                            {b.author} •{' '}
                            <span className="font-mono text-teal-800">{b.copy_id}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {formatDateIST(b.issued_on)}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-900">
                          {formatDateIST(b.due_on)}
                        </td>
                        <td className="px-4 py-3">
                          {b.days_overdue > 0 ? (
                            <Badge variant="destructive">
                              {b.days_overdue} day{b.days_overdue > 1 ? 's' : ''} overdue
                            </Badge>
                          ) : (
                            <Badge variant="success">
                              {b.days_left} day{b.days_left !== 1 ? 's' : ''} left
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">
                          {b.current_fine > 0 ? (
                            <span className="text-rose-600">Rs {b.current_fine}</span>
                          ) : (
                            <span className="text-slate-500">Rs 0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Borrow History */}
        <Card>
          <CardHeader>
            <CardTitle>Book Borrow History</CardTitle>
            <CardDescription>All books you have previously borrowed and returned.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {pastBorrows.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No past borrow history yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-y border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Book &amp; Copy ID</th>
                      <th className="px-4 py-3">Issued</th>
                      <th className="px-4 py-3">Due</th>
                      <th className="px-4 py-3">Returned</th>
                      <th className="px-4 py-3 text-right">Fine Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pastBorrows.map((b) => (
                      <tr key={b.loan_id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{b.title}</div>
                          <div className="font-mono text-xs text-slate-500">{b.copy_id}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {formatDateIST(b.issued_on)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {formatDateIST(b.due_on)}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-emerald-700">
                          {formatDateIST(b.returned_on)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-medium text-slate-700">
                          Rs {Number(b.fine_paid || 0)}
                        </td>
                      </tr>
                    ))}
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
