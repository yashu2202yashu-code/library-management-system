'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function DeleteStudentButton({
  studentId,
  studentName,
  rollNumber,
}: {
  studentId: string;
  studentName: string;
  rollNumber: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    const ok = window.confirm(
      `Delete student "${studentName}" (Roll Number: ${rollNumber})? This cannot be undone.`
    );
    if (!ok) return;

    setBusy(true);
    try {
      const res = await fetch(`/api/librarian/students/${studentId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        window.alert(data.error || 'Failed to delete student.');
        setBusy(false);
        return;
      }
      router.refresh();
    } catch {
      window.alert('Network error while deleting student.');
      setBusy(false);
    }
  }

  return (
    <Button
      size="sm"
      variant="ghost"
      className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
      disabled={busy}
      onClick={handleDelete}
      title={`Delete ${studentName}`}
    >
      <Trash2 className="h-3.5 w-3.5" />
      {busy ? 'Deleting...' : 'Delete'}
    </Button>
  );
}
