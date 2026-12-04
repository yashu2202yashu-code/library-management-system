'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';

export function NewBookClient({
  branches,
  categories,
}: {
  branches: { code: string; name: string }[];
  categories: { id: number; name: string }[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [publisher, setPublisher] = useState('');
  const [publishYear, setPublishYear] = useState('');
  const [edition, setEdition] = useState('');
  const [isbn, setIsbn] = useState('');
  const [branchCode, setBranchCode] = useState(branches[0]?.code ?? 'CSE');
  const [categoryId, setCategoryId] = useState(String(categories[0]?.id ?? 1));
  const [rack, setRack] = useState('');
  const [rowNo, setRowNo] = useState('');
  const [copies, setCopies] = useState('1');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const supabase = createClient();
    const { data: bookId, error: rpcErr } = await supabase.rpc('add_book', {
      p_title: title,
      p_author: author,
      p_publisher: publisher || null,
      p_year: publishYear ? Number(publishYear) : null,
      p_edition: edition || null,
      p_isbn: isbn || null,
      p_branch: branchCode,
      p_category: Number(categoryId),
      p_rack: rack,
      p_row: rowNo,
      p_copies: Number(copies),
    });

    setLoading(false);
    if (rpcErr || !bookId) {
      setError(rpcErr?.message || 'Failed to add book.');
      return;
    }

    router.push(`/librarian/books/${bookId}`);
    router.refresh();
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <Link
        href="/librarian/books"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Books
      </Link>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Add New Book Title</CardTitle>
          <CardDescription>
            Automatically generates the Title ID (e.g. CSE-0001) and individual Copy IDs with QR labels.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && <Alert variant="error">{error}</Alert>}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="title">Book Title *</Label>
                <Input
                  id="title"
                  required
                  placeholder="Introduction to Algorithms"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="author">Author(s) *</Label>
                <Input
                  id="author"
                  required
                  placeholder="Thomas H. Cormen"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="publisher">Publisher</Label>
                <Input
                  id="publisher"
                  placeholder="MIT Press"
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="year">Year of Publishing</Label>
                <Input
                  id="year"
                  type="number"
                  min={1900}
                  max={2100}
                  placeholder="2022"
                  value={publishYear}
                  onChange={(e) => setPublishYear(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edition">Edition</Label>
                <Input
                  id="edition"
                  placeholder="4th Edition"
                  value={edition}
                  onChange={(e) => setEdition(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="isbn">ISBN (optional)</Label>
                <Input
                  id="isbn"
                  placeholder="9780262046305"
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="branch">Branch *</Label>
                <Select
                  id="branch"
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value)}
                >
                  {branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="category">Category *</Label>
                <Select
                  id="category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rack">Rack *</Label>
                <Input
                  id="rack"
                  required
                  placeholder="R-04"
                  value={rack}
                  onChange={(e) => setRack(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="row">Row *</Label>
                <Input
                  id="row"
                  required
                  placeholder="2"
                  value={rowNo}
                  onChange={(e) => setRowNo(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="copies">Number of Physical Copies *</Label>
                <Input
                  id="copies"
                  type="number"
                  required
                  min={1}
                  max={200}
                  value={copies}
                  onChange={(e) => setCopies(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Link href="/librarian/books">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={loading}>
                {loading ? 'Creating Book & Copies...' : 'Add Book & Generate QR IDs'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
