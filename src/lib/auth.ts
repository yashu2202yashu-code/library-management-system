import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export type UserRole = 'student' | 'librarian';

export interface UserProfile {
  id: string;
  role: UserRole;
  is_head_librarian: boolean;
  full_name: string;
  email: string;
  created_at: string;
}

export interface StudentRecord {
  id: string;
  usn: string;
  branch_code: string;
  year: number;
}

export interface AuthContext {
  userId: string;
  profile: UserProfile;
  student: StudentRecord | null;
}

export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [{ data: profile }, { data: studentData }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, role, is_head_librarian, full_name, email, created_at')
      .eq('id', user.id)
      .single(),
    supabase
      .from('students')
      .select('id, usn, branch_code, year')
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  if (!profile) return null;

  return {
    userId: user.id,
    profile: profile as UserProfile,
    student: profile.role === 'student' ? (studentData ?? null) : null,
  };
});

export async function requireAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  return ctx;
}

export async function requireLibrarian(): Promise<AuthContext> {
  const ctx = await requireAuth();
  if (ctx.profile.role !== 'librarian') {
    redirect('/student');
  }
  return ctx;
}

export async function requireHeadLibrarian(): Promise<AuthContext> {
  const ctx = await requireLibrarian();
  if (!ctx.profile.is_head_librarian) {
    redirect('/librarian');
  }
  return ctx;
}

export async function requireStudent(): Promise<AuthContext> {
  const ctx = await requireAuth();
  if (ctx.profile.role !== 'student') {
    redirect('/librarian');
  }
  return ctx;
}
