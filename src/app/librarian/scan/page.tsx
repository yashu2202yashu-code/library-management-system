import { requireLibrarian } from '@/lib/auth';
import { AppShell } from '@/components/app-shell';
import { QrScannerClient } from '@/components/qr-scanner-client';

export default async function LibrarianScanPage() {
  const ctx = await requireLibrarian();

  return (
    <AppShell profile={ctx.profile}>
      <QrScannerClient />
    </AppShell>
  );
}
