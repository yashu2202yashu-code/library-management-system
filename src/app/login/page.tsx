'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Lock, Mail, ArrowRight, Hash, GraduationCap, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'student' | 'librarian'>('student');

  // Student fields
  const [rollNumber, setRollNumber] = useState('');
  const [studentEmail, setStudentEmail] = useState('');

  // Librarian fields
  const [libEmail, setLibEmail] = useState('');
  const [libPassword, setLibPassword] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleStudentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roll_number: rollNumber,
          email: studentEmail,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid Roll Number or email.');
        setLoading(false);
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const nextPath = params.get('next');
      if (nextPath && nextPath.startsWith('/')) {
        router.push(nextPath);
      } else {
        router.push('/student');
      }
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  }

  async function handleLibrarianSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: libEmail, password: libPassword }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid email or password.');
        setLoading(false);
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const nextPath = params.get('next');
      if (nextPath && nextPath.startsWith('/')) {
        router.push(nextPath);
      } else {
        router.push(data.role === 'librarian' ? '/librarian' : '/student');
      }
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-gradient-to-br from-[#f6f5f1] via-[#edf2f0] to-[#e6ecea] px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#0b2426] text-amber-400 shadow-lg mb-3 ring-1 ring-teal-900/20">
            <BookOpen className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            AthenaLib
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Engineering College Library Management System
          </p>
        </div>

        <Card className="border-stone-200/90 shadow-xl shadow-stone-900/5">
          <CardHeader className="pb-4">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1 mb-3 border border-stone-200/70">
              <button
                type="button"
                onClick={() => {
                  setMode('student');
                  setError('');
                }}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer',
                  mode === 'student'
                    ? 'bg-white text-teal-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                )}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                Student
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('librarian');
                  setError('');
                }}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer',
                  mode === 'librarian'
                    ? 'bg-white text-teal-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                )}
              >
                <Shield className="h-3.5 w-3.5" />
                Librarian
              </button>
            </div>

            <CardTitle className="text-lg">
              {mode === 'student' ? 'Student Sign In' : 'Librarian Sign In'}
            </CardTitle>
            <CardDescription>
              {mode === 'student'
                ? 'Enter your Roll Number and registered Gmail address.'
                : 'Sign in with your librarian email and password.'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {error && <Alert variant="error" className="mb-4">{error}</Alert>}

            {mode === 'student' ? (
              <form onSubmit={handleStudentSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="rollNumber">Roll Number</Label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <Input
                      id="rollNumber"
                      required
                      placeholder="e.g. 260372"
                      className="pl-9 font-mono uppercase"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="studentEmail">Gmail Address</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <Input
                      id="studentEmail"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@gmail.com"
                      className="pl-9"
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Signing in...' : 'Sign In as Student'}
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleLibrarianSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="libEmail">Email address</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <Input
                      id="libEmail"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="librarian@college.edu"
                      className="pl-9"
                      value={libEmail}
                      onChange={(e) => setLibEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="libPassword">Password</Label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-medium text-teal-800 hover:text-teal-950"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <Input
                      id="libPassword"
                      type="password"
                      required
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className="pl-9"
                      value={libPassword}
                      onChange={(e) => setLibPassword(e.target.value)}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Signing in...' : 'Sign In as Librarian'}
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-stone-500">
          New students are registered in person at the library desk.
        </p>
      </div>
    </div>
  );
}
