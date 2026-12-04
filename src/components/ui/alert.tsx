import * as React from 'react';
import { cn } from '@/lib/utils';

export function Alert({
  variant = 'info',
  className,
  children,
}: {
  variant?: 'info' | 'success' | 'warning' | 'error';
  className?: string;
  children: React.ReactNode;
}) {
  const styles = {
    info: 'border-teal-200 bg-teal-50 text-teal-950',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    warning: 'border-amber-200 bg-amber-50 text-amber-950',
    error: 'border-rose-200 bg-rose-50 text-rose-950',
  };

  return (
    <div
      role="alert"
      className={cn(
        'rounded-lg border px-4 py-3 text-sm leading-relaxed',
        styles[variant],
        className
      )}
    >
      {children}
    </div>
  );
}
