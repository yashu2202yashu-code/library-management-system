'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, Pencil, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';

interface UserItem {
  id: string;
  role: 'student' | 'librarian';
  is_head_librarian: boolean;
  full_name: string;
  email: string;
  students:
    | {
        usn: string;
        branch_code: string;
        year: number;
      }
    | {
        usn: string;
        branch_code: string;
        year: number;
      }[]
    | null;
}

function getStudentInfo(u: UserItem) {
  if (!u.students) return null;
  return Array.isArray(u.students) ? u.students[0] ?? null : u.students;
}

export function HeadUsersClient({
  initialUsers,
  branches,
}: {
  initialUsers: UserItem[];
  branches: { code: string; name: string }[];
}) {
  const router = useRouter();
  const [users, setUsers] = useState<UserItem[]>(initialUsers);
  const [libName, setLibName] = useState('');
  const [libEmail, setLibEmail] = useState('');
  const [libPassword, setLibPassword] = useState('');
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);

  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editUsn, setEditUsn] = useState('');
  const [editBranch, setEditBranch] = useState('CSE');
  const [editYear, setEditYear] = useState('1');

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  async function refreshUsers() {
    const res = await fetch('/api/librarian/users');
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users ?? []);
    }
  }

  async function handleAddLibrarian(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setBusy(true);

    const res = await fetch('/api/librarian/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: libName,
        email: libEmail,
        password: libPassword,
      }),
    });
    const data = await res.json();
    setBusy(false);

    if (!res.ok) {
      setStatus({ type: 'error', text: data.error || 'Failed to add co-librarian.' });
      return;
    }

    setLibName('');
    setLibEmail('');
    setLibPassword('');
    setStatus({ type: 'success', text: 'Co-librarian added successfully.' });
    await refreshUsers();
    router.refresh();
  }

  function startEdit(u: UserItem) {
    const stu = getStudentInfo(u);
    setEditingUser(u);
    setEditName(u.full_name);
    setEditEmail(u.email);
    setEditPassword('');
    setEditUsn(stu?.usn ?? '');
    setEditBranch(stu?.branch_code ?? 'CSE');
    setEditYear(stu ? String(stu.year) : '1');
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setStatus(null);
    setBusy(true);

    const payload: Record<string, unknown> = {
      full_name: editName,
      email: editEmail,
      password: editPassword,
    };

    if (editingUser.role === 'student') {
      payload.roll_number = editUsn;
      payload.branch_code = editBranch;
      payload.year = Number(editYear);
    }

    const res = await fetch(`/api/librarian/users/${editingUser.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setBusy(false);

    if (!res.ok) {
      setStatus({ type: 'error', text: data.error || 'Failed to update profile.' });
      return;
    }

    setEditingUser(null);
    setStatus({ type: 'success', text: 'User profile updated.' });
    await refreshUsers();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Librarians &amp; User Profiles
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Head Librarian controls: add co-librarians and edit profile information for all users.
        </p>
      </div>

      {status && (
        <Alert variant={status.type === 'success' ? 'success' : 'error'}>
          {status.text}
        </Alert>
      )}

      {/* Add Co-Librarian */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-teal-700" />
            Add Co-Librarian
          </CardTitle>
          <CardDescription>
            Create a co-librarian account. Co-librarians can manage books, students, and book issues/returns.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddLibrarian} className="grid gap-4 sm:grid-cols-4 items-end">
            <div className="space-y-1.5">
              <Label htmlFor="libName">Full Name</Label>
              <Input
                id="libName"
                required
                placeholder="Co-Librarian Name"
                value={libName}
                onChange={(e) => setLibName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="libEmail">Email</Label>
              <Input
                id="libEmail"
                type="email"
                required
                placeholder="colibrarian@gmail.com"
                value={libEmail}
                onChange={(e) => setLibEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="libPass">Password (min 8 chars)</Label>
              <Input
                id="libPass"
                type="password"
                required
                minLength={8}
                placeholder="••••••••"
                value={libPassword}
                onChange={(e) => setLibPassword(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={busy}>
              {busy ? 'Adding...' : 'Add Co-Librarian'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Edit Profile Modal/Card */}
      {editingUser && (
        <Card className="border-teal-300 shadow-md">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Edit Profile: {editingUser.full_name}</CardTitle>
              <CardDescription>
                Update profile details for this {editingUser.role}.
              </CardDescription>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setEditingUser(null)}
              aria-label="Close edit"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveEdit} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>New Password (leave blank to keep unchanged)</Label>
                <Input
                  type="password"
                  minLength={8}
                  placeholder="Optional new password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                />
              </div>

              {editingUser.role === 'student' && (
                <>
                  <div className="space-y-1.5">
                    <Label>Roll Number</Label>
                    <Input
                      required
                      className="font-mono uppercase"
                      value={editUsn}
                      onChange={(e) => setEditUsn(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Branch</Label>
                    <Select
                      value={editBranch}
                      onChange={(e) => setEditBranch(e.target.value)}
                    >
                      {branches.map((b) => (
                        <option key={b.code} value={b.code}>
                          {b.code}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Year</Label>
                    <Select
                      value={editYear}
                      onChange={(e) => setEditYear(e.target.value)}
                    >
                      <option value="1">1</option>
                      <option value="2">2</option>
                      <option value="3">3</option>
                      <option value="4">4</option>
                    </Select>
                  </div>
                </>
              )}

              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingUser(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? 'Saving...' : 'Save Profile Changes'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* All Users Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Library Users ({users.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-y border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const stu = getStudentInfo(u);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {u.full_name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="px-4 py-3">
                        {u.is_head_librarian ? (
                          <Badge variant="indigo" className="gap-1">
                            <ShieldCheck className="h-3 w-3" />
                            Head Librarian
                          </Badge>
                        ) : u.role === 'librarian' ? (
                          <Badge variant="default">Co-Librarian</Badge>
                        ) : (
                          <Badge variant="success">Student</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {stu ? (
                          <span className="font-mono">
                            {stu.usn} • {stu.branch_code} Y{stu.year}
                          </span>
                        ) : (
                          'Staff'
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEdit(u)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
