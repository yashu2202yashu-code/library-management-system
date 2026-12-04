'use client';

import React from 'react';
import Link from 'next/link';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  BookOpen,
  Library,
  CheckCircle2,
  BookMarked,
  AlertTriangle,
  GraduationCap,
  Users,
  IndianRupee,
  QrCode,
  Download,
} from 'lucide-react';
import { formatDateIST } from '@/lib/library-rules';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function LibrarianDashboardClient({
  stats,
  branchChart,
  monthlyIssuesChart,
  overdueRows,
  recentActivity,
}: {
  stats: {
    totalTitles: number;
    totalCopies: number;
    availableCopies: number;
    issuedCopies: number;
    overdueCount: number;
    registeredStudents: number;
    beneficiaries: number;
    finesCollected: number;
    finesPending: number;
  };
  branchChart: { branch: string; available: number; borrowed: number }[];
  monthlyIssuesChart: { month: string; issues: number }[];
  overdueRows: {
    id: string;
    copyId: string;
    bookTitle: string;
    studentName: string;
    usn: string;
    dueOn: string;
    daysOverdue: number;
    fineDue: number;
  }[];
  recentActivity: {
    id: number;
    type: string;
    fineCollected: number;
    createdAt: string;
    copyId: string;
    bookTitle: string;
    studentName: string;
    usn: string;
  }[];
}) {
  function exportOverdueCsv() {
    const headers = [
      'Copy ID',
      'Book Title',
      'Student Name',
      'Roll Number',
      'Due Date',
      'Days Overdue',
      'Fine Due (Rs)',
    ];
    const rows = [
      headers.join(','),
      ...overdueRows.map((r) =>
        [
          r.copyId,
          `"${r.bookTitle.replace(/"/g, '""')}"`,
          `"${r.studentName.replace(/"/g, '""')}"`,
          r.usn,
          r.dueOn,
          r.daysOverdue,
          r.fineDue,
        ].join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'overdue-books.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const kpis = [
    { label: 'Total Titles', value: stats.totalTitles, icon: Library, color: 'text-teal-700' },
    { label: 'Total Copies', value: stats.totalCopies, icon: BookOpen, color: 'text-slate-700' },
    {
      label: 'Available in Library',
      value: stats.availableCopies,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      sub: 'Not borrowed',
    },
    {
      label: 'Currently Borrowed',
      value: stats.issuedCopies,
      icon: BookMarked,
      color: 'text-amber-600',
    },
    {
      label: 'Overdue Books',
      value: stats.overdueCount,
      icon: AlertTriangle,
      color: stats.overdueCount > 0 ? 'text-rose-600' : 'text-slate-500',
    },
    {
      label: 'Registered Students',
      value: stats.registeredStudents,
      icon: GraduationCap,
      color: 'text-teal-700',
    },
    {
      label: 'Beneficiaries',
      value: stats.beneficiaries,
      icon: Users,
      color: 'text-teal-600',
      sub: 'Unique borrowers',
    },
    {
      label: 'Fines Collected',
      value: `Rs ${stats.finesCollected}`,
      icon: IndianRupee,
      color: 'text-emerald-600',
    },
    {
      label: 'Pending Overdue Fines',
      value: `Rs ${stats.finesPending}`,
      icon: IndianRupee,
      color: stats.finesPending > 0 ? 'text-rose-600' : 'text-slate-500',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Librarian Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Live overview of library stock, book circulation, students, and fines.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/librarian/scan">
            <Button>
              <QrCode className="h-4 w-4" />
              Scan QR / Issue &amp; Return
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>{kpi.label}</span>
                  <Icon className={`h-4 w-4 ${kpi.color}`} />
                </div>
                <div className={`text-2xl font-bold mt-2 ${kpi.color}`}>
                  {kpi.value}
                </div>
                {kpi.sub && (
                  <div className="text-[11px] text-slate-400 mt-0.5">{kpi.sub}</div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Books by Branch</CardTitle>
            <CardDescription>
              Available in library vs currently borrowed copies per branch.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {branchChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No book stock data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={branchChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="branch" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar
                    dataKey="available"
                    name="In Library"
                    stackId="a"
                    fill="#0f766e"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="borrowed"
                    name="Borrowed"
                    stackId="a"
                    fill="#d97706"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Book Issues per Month</CardTitle>
            <CardDescription>Monthly circulation trend (last 6 months).</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {monthlyIssuesChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No circulation data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyIssuesChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="issues" name="Books Issued" fill="#115e59" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Overdue & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Overdue Books</CardTitle>
              <CardDescription>Currently overdue returns and pending fines.</CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={exportOverdueCsv}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {overdueRows.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No overdue books right now.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-y border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Copy &amp; Title</th>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Due</th>
                      <th className="px-4 py-2.5 text-right">Fine</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overdueRows.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <Link
                            href={`/librarian/copy/${r.copyId}`}
                            className="font-mono font-semibold text-teal-800 hover:underline"
                          >
                            {r.copyId}
                          </Link>
                          <div className="text-slate-700 line-clamp-1">{r.bookTitle}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{r.studentName}</div>
                          <div className="font-mono text-slate-500">{r.usn}</div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {formatDateIST(r.dueOn)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-rose-600">
                          Rs {r.fineDue} ({r.daysOverdue}d)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest book issues, renewals, and returns.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {recentActivity.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No recent circulation activity.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentActivity.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            a.type === 'issue'
                              ? 'indigo'
                              : a.type === 'return'
                              ? 'success'
                              : 'warning'
                          }
                          className="capitalize"
                        >
                          {a.type}
                        </Badge>
                        <span className="font-mono font-semibold text-slate-800">
                          {a.copyId}
                        </span>
                      </div>
                      <div className="text-slate-600 mt-1">
                        {a.studentName} ({a.usn}) — {a.bookTitle}
                      </div>
                    </div>
                    {a.fineCollected > 0 && (
                      <span className="font-semibold text-emerald-700">
                        +Rs {a.fineCollected}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
