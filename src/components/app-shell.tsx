'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  LayoutDashboard,
  QrCode,
  Library,
  Users,
  GraduationCap,
  History,
  UserCog,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import type { UserProfile } from '@/lib/auth';

interface AppShellProps {
  profile: UserProfile;
  children: React.ReactNode;
}

export function AppShell({ profile, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLibrarian = profile.role === 'librarian';

  const navItems = isLibrarian
    ? [
        { href: '/librarian', label: 'Dashboard', icon: LayoutDashboard, exact: true },
        { href: '/librarian/scan', label: 'QR Scan & Desk', icon: QrCode },
        { href: '/librarian/books', label: 'Books & Stock', icon: Library },
        { href: '/catalog', label: 'Book Catalog', icon: BookOpen },
        { href: '/librarian/issues', label: 'Issued & History', icon: History },
        { href: '/librarian/students', label: 'Students', icon: GraduationCap },
        ...(profile.is_head_librarian
          ? [{ href: '/librarian/users', label: 'Librarians & Users', icon: Users }]
          : []),
        { href: '/account', label: 'Account', icon: UserCog },
      ]
    : [
        { href: '/student', label: 'My Borrowed Books', icon: BookOpen, exact: true },
        { href: '/catalog', label: 'Book Catalog', icon: Library },
        { href: '/account', label: 'Account', icon: UserCog },
      ];

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const NavList = () => (
    <nav className="flex-1 space-y-1 px-3 py-5">
      {navItems.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all',
              active
                ? 'bg-teal-800/90 text-white shadow-xs ring-1 ring-teal-500/30'
                : 'text-teal-100/75 hover:bg-white/8 hover:text-white'
            )}
          >
            <Icon
              className={cn(
                'h-4 w-4 shrink-0',
                active ? 'text-amber-300' : 'text-teal-300/60'
              )}
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f5f1]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0b2426] text-white border-r border-teal-950">
        <div className="flex h-16 items-center gap-3 px-5 border-b border-white/10">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/90 text-stone-950 shadow-xs">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">AthenaLib</div>
            <div className="text-[11px] font-medium text-teal-200/70">
              Engineering Library
            </div>
          </div>
        </div>

        <NavList />

        <div className="border-t border-white/10 p-4 bg-black/15">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-800 text-amber-300 font-semibold text-sm ring-1 ring-white/15">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">
                {profile.full_name}
              </div>
              <div className="flex items-center gap-1 text-xs text-teal-200/75">
                {profile.is_head_librarian ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                    <span className="text-amber-300 font-medium">Head Librarian</span>
                  </>
                ) : (
                  <span className="capitalize">{profile.role}</span>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-teal-100 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="no-print lg:hidden fixed top-0 inset-x-0 z-30 flex h-14 items-center justify-between bg-[#0b2426] text-white px-4 border-b border-teal-950">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/90 text-stone-950">
            <BookOpen className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold tracking-tight">AthenaLib</span>
        </div>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-teal-100 hover:bg-white/10"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-stone-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 flex w-64 flex-col bg-[#0b2426] text-white h-full shadow-2xl">
            <div className="flex h-14 items-center justify-between px-4 border-b border-white/10">
              <span className="text-sm font-bold">AthenaLib</span>
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-teal-200 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <NavList />
            <div className="border-t border-white/10 p-4">
              <div className="mb-2 text-xs font-medium text-teal-100 truncate">
                {profile.full_name}
              </div>
              <button
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-teal-100 hover:bg-white/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pt-14 lg:pt-0">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}
