'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Camera, CameraOff, QrCode, Search } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';

interface CopyLookupRow {
  id: string;
  rack: string;
  row_no: string;
  status: string;
}

export function QrScannerClient() {
  const router = useRouter();
  const [manualId, setManualId] = useState('');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [titleCopies, setTitleCopies] = useState<{
    bookTitle: string;
    copies: CopyLookupRow[];
  } | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  function extractCopyId(raw: string): string {
    const trimmed = raw.trim();
    const match = trimmed.match(/\/librarian\/copy\/([^/?#]+)/i);
    return (match ? match[1] : trimmed).toUpperCase();
  }

  async function stopScanner() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Ignore stop errors if already stopped
      }
      scannerRef.current = null;
    }
    setScanning(false);
  }

  async function startScanner() {
    setError('');
    setScanning(true);
    try {
      const html5Qr = new Html5Qrcode('qr-reader');
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decodedText) => {
          const copyId = extractCopyId(decodedText);
          await stopScanner();
          router.push(`/librarian/copy/${encodeURIComponent(copyId)}`);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch (err) {
      setScanning(false);
      setError(
        err instanceof Error
          ? `Camera unavailable: ${err.message}`
          : 'Unable to access camera. You can type the Copy ID manually below.'
      );
    }
  }

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  async function handleManualLookup(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setTitleCopies(null);

    const code = manualId.trim().toUpperCase();
    if (!code) return;

    // If it looks like a Copy ID (contains -C), go straight to copy page
    if (/-C\d+$/i.test(code)) {
      router.push(`/librarian/copy/${encodeURIComponent(code)}`);
      return;
    }

    // Otherwise check if it's a Title ID
    const supabase = createClient();
    const { data: book } = await supabase
      .from('books')
      .select('id, title, book_copies(id, rack, row_no, status)')
      .ilike('id', code)
      .maybeSingle();

    if (!book) {
      setError(`No book or copy found with ID "${code}".`);
      return;
    }

    setTitleCopies({
      bookTitle: book.title,
      copies: (book.book_copies ?? []) as CopyLookupRow[],
    });
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          QR Scan &amp; Circulation Desk
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Scan a book copy QR label or enter a Copy ID / Title ID to issue, return, or renew.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Camera Scanner */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-teal-700" />
              Camera QR Scanner
            </CardTitle>
            <CardDescription>
              Point your camera at the QR label on the book copy.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              id="qr-reader"
              className="w-full min-h-[220px] rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden"
            >
              {!scanning && (
                <span className="text-xs text-slate-400">Camera preview inactive</span>
              )}
            </div>

            {!scanning ? (
              <Button type="button" onClick={startScanner} className="w-full">
                <Camera className="h-4 w-4" />
                Start Camera Scanner
              </Button>
            ) : (
              <Button
                type="button"
                variant="destructive"
                onClick={stopScanner}
                className="w-full"
              >
                <CameraOff className="h-4 w-4" />
                Stop Scanner
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Manual ID Lookup */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-4 w-4 text-teal-700" />
              Manual ID Lookup
            </CardTitle>
            <CardDescription>
              Enter a Copy ID (e.g. CSE-0001-C01) or Title ID (e.g. CSE-0001).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleManualLookup} className="space-y-3">
              <Input
                placeholder="e.g. CSE-0001-C01 or CSE-0001"
                className="font-mono uppercase"
                value={manualId}
                onChange={(e) => setManualId(e.target.value)}
              />
              <Button type="submit" variant="secondary" className="w-full">
                Look Up Book / Copy
              </Button>
            </form>

            {titleCopies && (
              <div className="pt-2 space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Copies for: {titleCopies.bookTitle}
                </div>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 max-h-60 overflow-y-auto">
                  {titleCopies.copies.map((c) => (
                    <Link
                      key={c.id}
                      href={`/librarian/copy/${c.id}`}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50"
                    >
                      <div>
                        <div className="font-mono font-semibold text-teal-800">{c.id}</div>
                        <div className="text-slate-500">
                          Rack {c.rack}, Row {c.row_no}
                        </div>
                      </div>
                      <Badge
                        variant={
                          c.status === 'available'
                            ? 'success'
                            : c.status === 'issued'
                            ? 'warning'
                            : 'default'
                        }
                      >
                        {c.status}
                      </Badge>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
