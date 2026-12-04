'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';

export function RegisterStudentClient({
  branches,
}: {
  branches: { code: string; name: string }[];
}) {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [branchCode, setBranchCode] = useState(branches[0]?.code ?? 'CSE');
  const [year, setYear] = useState('1');

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setBusy(true);

    try {
      const res = await fetch('/api/students/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          roll_number: rollNumber,
          email,
          branch_code: branchCode,
          year: Number(year),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', text: data.error || 'Registration failed.' });
        setBusy(false);
        return;
      }

      router.push('/librarian/students');
      router.refresh();
    } catch {
      setStatus({ type: 'error', text: 'Network error while registering student.' });
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <Link
        href="/librarian/students"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Students
      </Link>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Register New Student</CardTitle>
          <CardDescription>
            Enter the student&apos;s details below to create their library account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {status && (
            <Alert variant={status.type === 'success' ? 'success' : 'error'}>
              {status.text}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="fullName">Full Name *</Label>
                <Input
                  id="fullName"
                  required
                  placeholder="Aarav Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rollNumber">Roll Number *</Label>
                <Input
                  id="rollNumber"
                  required
                  placeholder="1MS23CS001"
                  className="font-mono uppercase"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email">Student Gmail *</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  placeholder="student@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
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
                <Label htmlFor="year">Year *</Label>
                <Select
                  id="year"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                >
                  <option value="1">1st Year</option>
                  <option value="2">2nd Year</option>
                  <option value="3">3rd Year</option>
                  <option value="4">4th Year</option>
                </Select>
              </div>
            </div>

            <Button type="submit" disabled={busy}>
              <UserPlus className="h-4 w-4" />
              {busy ? 'Registering Student...' : 'Register Student'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
