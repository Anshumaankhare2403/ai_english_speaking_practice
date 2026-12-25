import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
  {
    variants: {
      variant: {
        default: 'border-sky-500/30 bg-sky-500/15 text-sky-400',
        emerald: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400',
        amber: 'border-amber-500/30 bg-amber-500/15 text-amber-400',
        rose: 'border-rose-500/30 bg-rose-500/15 text-rose-400',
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
