'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, RefreshCw, BookPlus, RotateCcw } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  BORROW_DURATION_DAYS,
  addDays,
  calcFine,
  calcRenewalDueDate,
  diffDays,
  formatDateIST,
  todayIST,
} from '@/lib/library-rules';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';

interface StudentLookup {
  id: string;
  usn: string;
  branch_code: string;
  year: number;
  full_name: string;
}

export function CopyDeskClient({
  copy,
  book,
  borrower,
}: {
  copy: { id: string; rack: string; row_no: string; status: string };
  book: {
    id: string;
    title: string;
    author: string;
    publish_year: number | null;
    branch_code: string;
    category: string;
    totalCopies: number;
    availableCopies: number;
  };
  borrower: {
    loanId: string;
    issuedOn: string;
    dueOn: string;
    renewCount: number;
    usn: string;
    branchCode: string;
    year: number;
    fullName: string;
  } | null;
}) {
  const router = useRouter();
  const [usnInput, setUsnInput] = useState('');
  const [studentPreview, setStudentPreview] = useState<StudentLookup | null>(null);
  const [studentNotFound, setStudentNotFound] = useState(false);
  const [fineCollected, setFineCollected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const today = todayIST();
  const fineDue = borrower ? calcFine(borrower.dueOn, today) : 0;
  const daysOverdue = borrower ? Math.max(0, diffDays(today, borrower.dueOn)) : 0;
  const renewalNewDue = calcRenewalDueDate(today);

  useEffect(() => {
    const trimmed = usnInput.trim().toUpperCase();
    if (trimmed.length < 3) {
      setStudentPreview(null);
      setStudentNotFound(false);
      return;
    }

    const timer = setTimeout(async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('students')
        .select('id, usn, branch_code, year, profiles(full_name)')
        .ilike('usn', trimmed)
        .maybeSingle();

      if (data) {
        setStudentPreview({
          id: data.id,
          usn: data.usn,
          branch_code: data.branch_code,
          year: data.year,
          full_name:
            (data.profiles as unknown as { full_name: string } | null)?.full_name ?? '',
        });
        setStudentNotFound(false);
      } else {
        setStudentPreview(null);
        setStudentNotFound(true);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [usnInput]);

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.rpc('issue_book', {
      p_copy: copy.id,
      p_usn: usnInput.trim().toUpperCase(),
    });
    setBusy(false);

    if (error) {
      setFeedback({ type: 'error', text: error.message });
      return;
    }

    setUsnInput('');
    setStudentPreview(null);
    setFeedback({
      type: 'success',
      text: `Book issued! Due date is ${formatDateIST(addDays(today, BORROW_DURATION_DAYS))}.`,
    });
    router.refresh();
  }

  async function handleReturn() {
    setFeedback(null);
    if (fineDue > 0 && !fineCollected) {
      setFeedback({
        type: 'error',
        text: `Please collect Rs ${fineDue} and tick "Fine collected" before accepting return.`,
      });
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.rpc('return_book', {
      p_copy: copy.id,
      p_fine_collected: fineCollected,
    });
    setBusy(false);

    if (error) {
      setFeedback({ type: 'error', text: error.message });
      return;
    }

    setFineCollected(false);
    setFeedback({
      type: 'success',
      text: `Book returned! Place back in Rack ${copy.rack}, Row ${copy.row_no}.`,
    });
    router.refresh();
  }

  async function handleRenew() {
    setFeedback(null);
    if (fineDue > 0 && !fineCollected) {
      setFeedback({
        type: 'error',
        text: `Please collect Rs ${fineDue} and tick "Fine collected" before renewing.`,
      });
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { data: newDue, error } = await supabase.rpc('renew_loan', {
      p_copy: copy.id,
      p_fine_collected: fineCollected,
    });
    setBusy(false);

    if (error) {
      setFeedback({ type: 'error', text: error.message });
      return;
    }

    setFineCollected(false);
    setFeedback({
      type: 'success',
      text: `Book renewed for 15 days from today! New due date: ${formatDateIST(
        newDue as string
      )}.`,
    });
    router.refresh();
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <Link
          href="/librarian/scan"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Scanner
        </Link>
        <Link
          href={`/librarian/books/${book.id}`}
          className="text-xs font-medium text-teal-700 hover:text-teal-900"
        >
          View Title Stock ({book.id}) →
        </Link>
      </div>

      {feedback && (
        <Alert variant={feedback.type === 'success' ? 'success' : 'error'}>
          {feedback.text}
        </Alert>
      )}

      {/* Book & Copy Summary */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-teal-800 bg-teal-50 px-2.5 py-1 rounded">
                {copy.id}
              </span>
              <Badge variant="default">{book.branch_code}</Badge>
              <Badge variant="indigo">{book.category}</Badge>
            </div>
            <Badge
              variant={
                copy.status === 'available'
                  ? 'success'
                  : copy.status === 'issued'
                  ? 'warning'
                  : 'destructive'
              }
              className="text-xs px-3 py-1 capitalize"
            >
              {copy.status}
            </Badge>
          </div>
          <CardTitle className="text-xl mt-2">{book.title}</CardTitle>
          <CardDescription>
            by {book.author}
            {book.publish_year ? ` • ${book.publish_year}` : ''}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl bg-slate-50 p-4 border border-slate-100 text-sm">
            <div>
              <div className="text-xs text-slate-500">Shelf Location</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                Rack {copy.rack}, Row {copy.row_no}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Available in Library</div>
              <div className="font-bold text-emerald-600 mt-0.5">
                {book.availableCopies} / {book.totalCopies}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Title ID</div>
              <div className="font-mono font-medium text-slate-800 mt-0.5">{book.id}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Copy Status</div>
              <div className="font-medium text-slate-800 capitalize mt-0.5">
                {copy.status}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Area */}
      {copy.status === 'available' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookPlus className="h-5 w-5 text-teal-700" />
              Issue Book Copy
            </CardTitle>
            <CardDescription>
              Enter the student&apos;s Roll Number to issue this copy for 15 days (until{' '}
              {formatDateIST(addDays(today, BORROW_DURATION_DAYS))}).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleIssue} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="usn">Student Roll Number</Label>
                <Input
                  id="usn"
                  required
                  placeholder="e.g. 1MS23CS001"
                  className="font-mono uppercase max-w-sm"
                  value={usnInput}
                  onChange={(e) => setUsnInput(e.target.value)}
                />
              </div>

              {studentPreview && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    {studentPreview.full_name}
                  </div>
                  <div className="text-xs text-emerald-800 mt-1 space-x-3">
                    <span>Roll Number: {studentPreview.usn}</span>
                    <span>
                      • {studentPreview.branch_code} Year {studentPreview.year}
                    </span>
                  </div>
                </div>
              )}

              {studentNotFound && (
                <Alert variant="warning">
                  No student found with Roll Number &quot;{usnInput.toUpperCase()}&quot;.{' '}
                  <Link
                    href="/librarian/students/new"
                    className="font-semibold underline ml-1"
                  >
                    Register student first →
                  </Link>
                </Alert>
              )}

              <Button type="submit" disabled={busy || !studentPreview}>
                {busy ? 'Issuing...' : 'Confirm Issue (15 Days)'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {copy.status === 'issued' && borrower && (
        <Card>
          <CardHeader>
            <CardTitle>Present Borrower &amp; Return / Renew</CardTitle>
            <CardDescription>
              Issued on {formatDateIST(borrower.issuedOn)} • Renewals used:{' '}
              {borrower.renewCount}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-slate-200 p-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">Student Name</div>
                <div className="font-semibold text-slate-900">{borrower.fullName}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Roll Number</div>
                <div className="font-mono font-semibold text-slate-900">
                  {borrower.usn}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Branch &amp; Year</div>
                <div className="font-medium text-slate-900">
                  {borrower.branchCode} • Year {borrower.year}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Due Date</div>
                <div className="font-semibold text-slate-900">
                  {formatDateIST(borrower.dueOn)}
                  {daysOverdue > 0 && (
                    <span className="ml-2 text-xs font-semibold text-rose-600">
                      ({daysOverdue} day{daysOverdue > 1 ? 's' : ''} overdue)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {fineDue > 0 ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 space-y-3">
                <div className="text-sm font-semibold text-rose-900">
                  Overdue Fine Due: Rs {fineDue} (Rs 1/day)
                </div>
                <label className="flex items-center gap-2.5 text-sm font-medium text-rose-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fineCollected}
                    onChange={(e) => setFineCollected(e.target.checked)}
                    className="h-4 w-4 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                  />
                  Fine of Rs {fineDue} collected offline at the desk
                </label>
              </div>
            ) : (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                No fine due. Renewing today sets the new due date to{' '}
                <strong>{formatDateIST(renewalNewDue)}</strong> (15 days from today).
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button
                variant="success"
                disabled={busy || (fineDue > 0 && !fineCollected)}
                onClick={handleReturn}
              >
                <RotateCcw className="h-4 w-4" />
                Accept Return
              </Button>
              <Button
                variant="outline"
                disabled={busy || (fineDue > 0 && !fineCollected)}
                onClick={handleRenew}
              >
                <RefreshCw className="h-4 w-4" />
                Renew (+15 Days from Today)
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
