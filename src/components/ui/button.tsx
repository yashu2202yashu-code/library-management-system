import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-teal-800 text-white shadow-xs hover:bg-teal-900 active:bg-teal-950',
        secondary:
          'bg-stone-100 text-stone-900 hover:bg-stone-200 border border-stone-200',
        outline:
          'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 hover:text-stone-900 shadow-2xs',
        ghost: 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
        destructive:
          'bg-rose-700 text-white shadow-xs hover:bg-rose-800',
        success:
          'bg-emerald-700 text-white shadow-xs hover:bg-emerald-800',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-11 rounded-lg px-6 text-base',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = 'Button';
