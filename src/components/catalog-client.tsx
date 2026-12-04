'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Search, BookOpen, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export interface CatalogBook {
  id: string;
  title: string;
  author: string;
  publish_year: number | null;
  branch_code: string;
  category: string;
  total: number;
  available: number;
}

export function CatalogClient({
  branches,
  categories,
  initialBooks,
  isLibrarian,
}: {
  branches: { code: string; name: string }[];
  categories: { id: number; name: string }[];
  initialBooks: CatalogBook[];
  isLibrarian: boolean;
}) {
  const [query, setQuery] = useState('');
  const [branch, setBranch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [books, setBooks] = useState<CatalogBook[]>(initialBooks);
  const [loading, setLoading] = useState(false);

  const pageSize = 20;

  const fetchBooks = useCallback(
    async (
      qVal: string,
      branchVal: string,
      catVal: string,
      availVal: boolean,
      pageVal: number
    ) => {
      setLoading(true);
      const supabase = createClient();
      const { data, error } = await supabase.rpc('get_catalog', {
        q: qVal.trim() || null,
        p_branch: branchVal || null,
        p_category: catVal ? Number(catVal) : null,
        p_available: availVal,
        p_limit: pageSize,
        p_offset: pageVal * pageSize,
      });
      if (!error && data) {
        setBooks(data as CatalogBook[]);
      }
      setLoading(false);
    },
    []
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBooks(query, branch, categoryId, availableOnly, page);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, branch, categoryId, availableOnly, page, fetchBooks]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Library Catalog
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Search books by title, author, book ID, or ISBN and check live copy availability.
          </p>
        </div>
        {isLibrarian && (
          <Link href="/librarian/books/new">
            <Button>Add New Book</Button>
          </Link>
        )}
      </div>

      {/* Search & Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-12 items-center">
            <div className="relative md:col-span-5">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search title, author, book ID (e.g. CSE-0001), or ISBN..."
                className="pl-9"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </div>
            <div className="md:col-span-3">
              <Select
                aria-label="Filter by branch"
                value={branch}
                onChange={(e) => {
                  setBranch(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-2">
              <Select
                aria-label="Filter by category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <label className="md:col-span-2 flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => {
                  setAvailableOnly(e.target.checked);
                  setPage(0);
                }}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-500"
              />
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              Available only
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-40 rounded-xl border border-slate-200 bg-white p-5 animate-pulse"
            >
              <div className="h-4 w-24 bg-slate-200 rounded mb-3" />
              <div className="h-5 w-3/4 bg-slate-200 rounded mb-2" />
              <div className="h-4 w-1/2 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : books.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-slate-300 mb-3" />
            <p className="text-base font-semibold text-slate-800">
              This book is not in the library
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Try adjusting your search keywords or clearing filters.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => {
            const avail = Number(book.available);
            const total = Number(book.total);
            return (
              <Link
                key={book.id}
                href={isLibrarian ? `/librarian/books/${book.id}` : `/catalog/${book.id}`}
                className="group block"
              >
                <Card className="h-full transition-all group-hover:border-teal-300 group-hover:shadow-md">
                  <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-mono text-xs font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded">
                          {book.id}
                        </span>
                        <Badge variant="default">{book.category}</Badge>
                      </div>
                      <h2 className="font-semibold text-slate-900 group-hover:text-teal-800 line-clamp-2">
                        {book.title}
                      </h2>
                      <p className="text-sm text-slate-600 mt-1 line-clamp-1">
                        {book.author}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {book.branch_code}
                        {book.publish_year ? ` • ${book.publish_year}` : ''}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Total copies: <strong className="text-slate-800">{total}</strong>
                      </span>
                      <Badge variant={avail > 0 ? 'success' : 'warning'}>
                        {avail > 0 ? `${avail} in library` : 'All borrowed'}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between pt-2">
        <span className="text-xs text-slate-500">Page {page + 1}</span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0 || loading}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={books.length < pageSize || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
