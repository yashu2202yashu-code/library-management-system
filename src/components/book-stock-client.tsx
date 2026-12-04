'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, Printer, Save, QrCode } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDateIST } from '@/lib/library-rules';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';

interface CopyItem {
  id: string;
  rack: string;
  row_no: string;
  status: string;
  qrDataUrl: string;
  activeBorrow: {
    due_on: string;
    usn: string;
    student_name: string;
  } | null;
}

export function BookStockClient({
  book,
  branches,
  categories,
  copies,
}: {
  book: {
    id: string;
    title: string;
    author: string;
    publisher: string | null;
    publish_year: number | null;
    edition: string | null;
    isbn: string | null;
    branch_code: string;
    category_id: number;
  };
  branches: { code: string; name: string }[];
  categories: { id: number; name: string }[];
  copies: CopyItem[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [publisher, setPublisher] = useState(book.publisher ?? '');
  const [publishYear, setPublishYear] = useState(
    book.publish_year ? String(book.publish_year) : ''
  );
  const [edition, setEdition] = useState(book.edition ?? '');
  const [isbn, setIsbn] = useState(book.isbn ?? '');
  const [categoryId, setCategoryId] = useState(String(book.category_id));

  const [addRack, setAddRack] = useState(copies[0]?.rack ?? 'R-01');
  const [addRow, setAddRow] = useState(copies[0]?.row_no ?? '1');
  const [addCount, setAddCount] = useState('1');

  const [printMode, setPrintMode] = useState<'none' | 'all' | string>('none');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  const availableCount = copies.filter((c) => c.status === 'available').length;
  const issuedCount = copies.filter((c) => c.status === 'issued').length;
  const unavailableCount = copies.filter(
    (c) => !['available', 'issued'].includes(c.status)
  ).length;

  async function handleSaveBook(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('books')
      .update({
        title: title.trim(),
        author: author.trim(),
        publisher: publisher.trim() || null,
        publish_year: publishYear ? Number(publishYear) : null,
        edition: edition.trim() || null,
        isbn: isbn.trim() || null,
        category_id: Number(categoryId),
      })
      .eq('id', book.id);

    setBusy(false);
    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      setMessage({ type: 'success', text: 'Book details updated.' });
      router.refresh();
    }
  }

  async function handleAddCopies(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.rpc('add_book_copies', {
      p_book_id: book.id,
      p_rack: addRack,
      p_row: addRow,
      p_copies: Number(addCount),
    });
    setBusy(false);
    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      setMessage({ type: 'success', text: `Added ${addCount} new physical copy(ies).` });
      router.refresh();
    }
  }

  async function handleUpdateCopy(
    copyId: string,
    rack: string,
    row_no: string,
    status: string
  ) {
    setMessage(null);
    const supabase = createClient();
    const { error } = await supabase
      .from('book_copies')
      .update({ rack, row_no, status })
      .eq('id', copyId);

    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      setMessage({ type: 'success', text: `Updated ${copyId}.` });
      router.refresh();
    }
  }

  function triggerPrint(target: 'all' | string) {
    setPrintMode(target);
    setTimeout(() => {
      window.print();
    }, 100);
  }

  const labelsToPrint =
    printMode === 'all'
      ? copies
      : printMode !== 'none'
      ? copies.filter((c) => c.id === printMode)
      : copies;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <Link
          href="/librarian/books"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Books & Stock
        </Link>

        <Button variant="outline" onClick={() => triggerPrint('all')}>
          <Printer className="h-4 w-4" />
          Print A4 QR Sheet ({copies.length} labels)
        </Button>
      </div>

      {message && (
        <div className="no-print">
          <Alert variant={message.type === 'success' ? 'success' : 'error'}>
            {message.text}
          </Alert>
        </div>
      )}

      {/* Stock Summary */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Total Copies</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{copies.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Available in Library</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">{availableCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Currently Borrowed</div>
            <div className="text-2xl font-bold text-amber-600 mt-1">{issuedCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Lost / Damaged / Withdrawn</div>
            <div className="text-2xl font-bold text-slate-500 mt-1">{unavailableCount}</div>
          </CardContent>
        </Card>
      </div>

      <div className="no-print grid gap-6 lg:grid-cols-3">
        {/* Edit Book Metadata */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-teal-800 bg-teal-50 px-2.5 py-1 rounded">
                {book.id}
              </span>
              <Badge>{branches.find((b) => b.code === book.branch_code)?.code}</Badge>
            </div>
            <CardTitle>Book Details</CardTitle>
            <CardDescription>Edit bibliographic information.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveBook} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Author</Label>
                <Input value={author} onChange={(e) => setAuthor(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Publisher</Label>
                <Input value={publisher} onChange={(e) => setPublisher(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Year</Label>
                <Input
                  type="number"
                  value={publishYear}
                  onChange={(e) => setPublishYear(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Edition</Label>
                <Input value={edition} onChange={(e) => setEdition(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>ISBN</Label>
                <Input value={isbn} onChange={(e) => setIsbn(e.target.value)} />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" disabled={busy}>
                  <Save className="h-4 w-4" />
                  Save Changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Add More Copies */}
        <Card>
          <CardHeader>
            <CardTitle>Add Physical Copies</CardTitle>
            <CardDescription>
              Increments total &amp; available stock in the library.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddCopies} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Rack</Label>
                <Input
                  required
                  value={addRack}
                  onChange={(e) => setAddRack(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Row</Label>
                <Input
                  required
                  value={addRow}
                  onChange={(e) => setAddRow(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Copies to Add</Label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={addCount}
                  onChange={(e) => setAddCount(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                <Plus className="h-4 w-4" />
                Add Copies
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Physical Copies Table */}
      <Card className="no-print">
        <CardHeader>
          <CardTitle>Physical Copies &amp; QR Codes</CardTitle>
          <CardDescription>
            Each physical copy has a unique Copy ID and scannable QR label.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-y border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Copy ID</th>
                  <th className="px-4 py-3">Rack</th>
                  <th className="px-4 py-3">Row</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Present Borrower</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {copies.map((copy) => (
                  <CopyRow
                    key={copy.id}
                    copy={copy}
                    onUpdate={handleUpdateCopy}
                    onPrintSingle={() => triggerPrint(copy.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Printable QR Labels Sheet (visible in print, or previewed) */}
      <div className="hidden print-only">
        <div className="grid grid-cols-3 gap-4">
          {labelsToPrint.map((copy) => (
            <div
              key={copy.id}
              className="border border-slate-300 rounded-lg p-3 flex flex-col items-center text-center break-inside-avoid"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={copy.qrDataUrl}
                alt={`QR ${copy.id}`}
                className="w-28 h-28"
              />
              <div className="font-mono text-xs font-bold text-slate-900 mt-1">
                {copy.id}
              </div>
              <div className="text-[11px] text-slate-700 line-clamp-2 mt-0.5">
                {book.title}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CopyRow({
  copy,
  onUpdate,
  onPrintSingle,
}: {
  copy: CopyItem;
  onUpdate: (id: string, rack: string, row: string, status: string) => Promise<void>;
  onPrintSingle: () => void;
}) {
  const [rack, setRack] = useState(copy.rack);
  const [rowNo, setRowNo] = useState(copy.row_no);
  const [status, setStatus] = useState(copy.status);
  const isIssued = copy.status === 'issued';

  return (
    <tr className="hover:bg-slate-50/70">
      <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800">
        <Link href={`/librarian/copy/${copy.id}`} className="hover:underline">
          {copy.id}
        </Link>
      </td>
      <td className="px-4 py-3">
        <Input
          className="h-8 w-20 text-xs"
          value={rack}
          disabled={isIssued}
          onChange={(e) => setRack(e.target.value)}
        />
      </td>
      <td className="px-4 py-3">
        <Input
          className="h-8 w-16 text-xs"
          value={rowNo}
          disabled={isIssued}
          onChange={(e) => setRowNo(e.target.value)}
        />
      </td>
      <td className="px-4 py-3">
        {isIssued ? (
          <Badge variant="warning">Issued</Badge>
        ) : (
          <Select
            className="h-8 w-32 text-xs"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="available">Available</option>
            <option value="lost">Lost</option>
            <option value="damaged">Damaged</option>
            <option value="withdrawn">Withdrawn</option>
          </Select>
        )}
      </td>
      <td className="px-4 py-3 text-xs">
        {copy.activeBorrow ? (
          <div>
            <div className="font-medium text-slate-900">
              {copy.activeBorrow.student_name} ({copy.activeBorrow.usn})
            </div>
            <div className="text-slate-500">
              Due {formatDateIST(copy.activeBorrow.due_on)}
            </div>
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className="px-4 py-3 text-right">
        <div className="flex items-center justify-end gap-1.5">
          {!isIssued && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onUpdate(copy.id, rack, rowNo, status)}
            >
              Save
            </Button>
          )}
          <Link href={`/librarian/copy/${copy.id}`}>
            <Button size="sm" variant="secondary">
              <QrCode className="h-3.5 w-3.5" />
              Desk
            </Button>
          </Link>
          <Button size="sm" variant="ghost" onClick={onPrintSingle} title="Print single QR">
            <Printer className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );
}
