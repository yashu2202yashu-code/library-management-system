import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';

export default async function HomePage() {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  redirect(ctx.profile.role === 'librarian' ? '/librarian' : '/student');
}
