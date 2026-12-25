import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
  {
    variants: {
      variant: {
        default:
          'border-[var(--border-subtle)] bg-[var(--accent-primary)]/10 text-[var(--text-primary)]',
        emerald: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
        amber: 'border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-400',
        rose: 'border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-400',
        muted: 'border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-secondary)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
