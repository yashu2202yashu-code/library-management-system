'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { formatDateIST } from '@/lib/library-rules';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export interface IssueRecord {
  id: string;
  copyId: string;
  bookTitle: string;
  bookId: string;
  studentName: string;
  usn: string;
  branchCode: string;
  issuedOn: string;
  dueOn: string;
  returnedOn: string | null;
  renewCount: number;
  currentFine: number;
  finePaid: number;
  isOverdue: boolean;
}

export function IssuesHistoryClient({ records }: { records: IssueRecord[] }) {
  const [tab, setTab] = useState<'active' | 'overdue' | 'returned' | 'all'>('active');

  const filtered = records.filter((r) => {
    if (tab === 'active') return r.returnedOn === null;
    if (tab === 'overdue') return r.isOverdue;
    if (tab === 'returned') return r.returnedOn !== null;
    return true;
  });

  function exportCsv() {
    const headers = [
      'Copy ID',
      'Book Title',
      'Student Name',
      'Roll Number',
      'Issued On',
      'Due On',
      'Returned On',
      'Renewals',
      'Current Fine (Rs)',
      'Fine Paid (Rs)',
    ];
    const csvRows = [
      headers.join(','),
      ...filtered.map((r) =>
        [
          r.copyId,
          `"${r.bookTitle.replace(/"/g, '""')}"`,
          `"${r.studentName.replace(/"/g, '""')}"`,
          r.usn,
          r.issuedOn,
          r.dueOn,
          r.returnedOn ?? '',
          r.renewCount,
          r.currentFine,
          r.finePaid,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `library-issued-books-${tab}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Issued Books &amp; Borrow History
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track currently borrowed books, overdue returns, and complete circulation history.
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'active', label: 'Currently Borrowed' },
            { key: 'overdue', label: 'Overdue' },
            { key: 'returned', label: 'Returned History' },
            { key: 'all', label: 'All Records' },
          ] as const
        ).map((t) => (
          <Button
            key={t.key}
            size="sm"
            variant={tab === t.key ? 'default' : 'outline'}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No records in this view.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Copy ID</th>
                    <th className="px-4 py-3">Book</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Issued</th>
                    <th className="px-4 py-3">Due</th>
                    <th className="px-4 py-3">Status / Fine</th>
                    <th className="px-4 py-3 text-right">Desk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800">
                        {r.copyId}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{r.bookTitle}</div>
                        <div className="text-xs text-slate-500">
                          Renewals: {r.renewCount}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{r.studentName}</div>
                        <div className="font-mono text-xs text-slate-500">
                          {r.usn}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {formatDateIST(r.issuedOn)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-800">
                        {formatDateIST(r.dueOn)}
                      </td>
                      <td className="px-4 py-3">
                        {r.returnedOn ? (
                          <div className="space-y-0.5">
                            <Badge variant="success">
                              Returned {formatDateIST(r.returnedOn)}
                            </Badge>
                            {r.finePaid > 0 && (
                              <div className="text-xs text-slate-500">
                                Fine paid: Rs {r.finePaid}
                              </div>
                            )}
                          </div>
                        ) : r.isOverdue ? (
                          <Badge variant="destructive">
                            Overdue • Rs {r.currentFine}
                          </Badge>
                        ) : (
                          <Badge variant="warning">Borrowed</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/librarian/copy/${r.copyId}`}
                          className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                        >
                          Open →
                        </Link>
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
  );
}
