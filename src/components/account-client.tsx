'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { StudentRecord, UserProfile } from '@/lib/auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';

export function AccountClient({
  profile,
  student,
}: {
  profile: UserProfile;
  student: StudentRecord | null;
}) {
  const router = useRouter();
  const isLibrarian = profile.role === 'librarian';

  // Librarian self-update state
  const [fullName, setFullName] = useState(profile.full_name);
  const [email, setEmail] = useState(profile.email);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLibrarianUpdate(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);

    if (password && password.length < 8) {
      setStatus({ type: 'error', msg: 'New password must be at least 8 characters.' });
      return;
    }
    if (password && password !== confirm) {
      setStatus({ type: 'error', msg: 'Passwords do not match.' });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/account/librarian', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          email,
          new_password: password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', msg: data.error || 'Failed to update account.' });
      } else {
        setPassword('');
        setConfirm('');
        setStatus({
          type: 'success',
          msg: 'Your email, name, and password settings have been updated.',
        });
        router.refresh();
      }
    } catch {
      setStatus({ type: 'error', msg: 'Network error. Please try again.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    if (password.length < 8) {
      setStatus({ type: 'error', msg: 'Password must be at least 8 characters.' });
      return;
    }
    if (password !== confirm) {
      setStatus({ type: 'error', msg: 'Passwords do not match.' });
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setStatus({ type: 'error', msg: error.message });
    } else {
      setPassword('');
      setConfirm('');
      setStatus({ type: 'success', msg: 'Your password has been updated.' });
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Account Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          {isLibrarian
            ? 'Manage your librarian login email, name, and password.'
            : 'View your library profile and update your password.'}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile Details</CardTitle>
          <CardDescription>
            {isLibrarian
              ? 'Your current librarian account role and details.'
              : 'Profile information is managed by the Head Librarian.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
          <div>
            <div className="text-xs font-medium text-slate-500">Full Name</div>
            <div className="font-semibold text-slate-900 mt-0.5">{profile.full_name}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Email</div>
            <div className="font-medium text-slate-900 mt-0.5">{profile.email}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Role</div>
            <div className="mt-1">
              <Badge variant={profile.is_head_librarian ? 'indigo' : 'default'}>
                {profile.is_head_librarian
                  ? 'Head Librarian'
                  : profile.role === 'librarian'
                  ? 'Librarian'
                  : 'Student'}
              </Badge>
            </div>
          </div>

          {student && (
            <>
              <div>
                <div className="text-xs font-medium text-slate-500">Roll Number</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">{student.usn}</div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">Branch & Year</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {student.branch_code} • Year {student.year}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {isLibrarian ? (
        <Card>
          <CardHeader>
            <CardTitle>Update Email &amp; Password</CardTitle>
            <CardDescription>
              Change your login email, display name, or password. Leave password blank to keep your current password.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLibrarianUpdate} className="space-y-4">
              {status && (
                <Alert variant={status.type === 'success' ? 'success' : 'error'}>
                  {status.msg}
                </Alert>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="lib-name">Full Name</Label>
                  <Input
                    id="lib-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lib-email">Login Email</Label>
                  <Input
                    id="lib-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="new-pass">New Password (optional)</Label>
                  <Input
                    id="new-pass"
                    type="password"
                    minLength={8}
                    placeholder="Min 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-pass">Confirm New Password</Label>
                  <Input
                    id="confirm-pass"
                    type="password"
                    minLength={8}
                    placeholder="Repeat new password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" disabled={loading}>
                {loading ? 'Saving...' : 'Save Account Changes'}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>Update your login password at any time.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              {status && (
                <Alert variant={status.type === 'success' ? 'success' : 'error'}>
                  {status.msg}
                </Alert>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="new-pass">New Password</Label>
                <Input
                  id="new-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-pass">Confirm New Password</Label>
                <Input
                  id="confirm-pass"
                  type="password"
                  required
                  minLength={8}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={loading}>
                {loading ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
