import Link from 'next/link';
import { UserPlus, GraduationCap } from 'lucide-react';
import { requireLibrarian } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { DeleteStudentButton } from '@/components/delete-student-button';

export default async function LibrarianStudentsPage() {
  const ctx = await requireLibrarian();
  const supabase = await createClient();

  const { data: students } = await supabase
    .from('students')
    .select(
      `
      id, usn, branch_code, year,
      profiles(full_name, email, created_at)
    `
    )
    .order('usn');

  return (
    <AppShell profile={ctx.profile}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Registered Students
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Students registered at the library desk with their Roll Number and Gmail.
            </p>
          </div>
          <Link href="/librarian/students/new">
            <Button>
              <UserPlus className="h-4 w-4" />
              Register Student
            </Button>
          </Link>
        </div>

        <Card>
          <CardContent className="p-0">
            {!students || students.length === 0 ? (
              <div className="py-16 text-center">
                <GraduationCap className="mx-auto h-10 w-10 text-slate-300 mb-3" />
                <p className="text-sm font-semibold text-slate-800">
                  No students registered yet
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Register a student with their Roll Number and Gmail address.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Roll Number</th>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Gmail</th>
                      <th className="px-4 py-3">Branch &amp; Year</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((s) => {
                      const p = s.profiles as unknown as {
                        full_name: string;
                        email: string;
                      } | null;
                      const fullName = p?.full_name ?? '—';
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800">
                            {s.usn}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {fullName}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{p?.email ?? '—'}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <Badge>{s.branch_code}</Badge>
                              <span className="text-xs text-slate-600">Year {s.year}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <DeleteStudentButton
                              studentId={s.id}
                              studentName={fullName}
                              rollNumber={s.usn}
                            />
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
