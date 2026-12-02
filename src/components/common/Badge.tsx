import React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps {
  variant?: 'gold' | 'emerald' | 'amber' | 'rose' | 'sky' | 'muted' | 'outline';
  size?: 'sm' | 'md';
  children: React.ReactNode;
  className?: string;
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'muted',
  size = 'md',
  children,
  className,
  dot = false,
}) => {
  const variantStyles = {
    gold: 'bg-amber-500/10 text-amber-500 dark:text-amber-400 border-amber-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-600/10 text-amber-700 dark:text-amber-300 border-amber-600/20',
    rose: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
    sky: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',
    muted: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/20',
    outline: 'border border-theme text-secondary bg-transparent',
  };

  const dotColors = {
    gold: 'bg-amber-400',
    emerald: 'bg-emerald-400',
    amber: 'bg-amber-400',
    rose: 'bg-rose-400',
    sky: 'bg-sky-400',
    muted: 'bg-zinc-400',
    outline: 'bg-zinc-400',
  };

  const sizeStyles = {
    sm: 'text-xs px-2 py-0.5 font-medium',
    md: 'text-xs px-2.5 py-1 font-semibold tracking-wide',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border uppercase',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full animate-pulse', dotColors[variant])} />}
      {children}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: string; className?: string }> = ({ status, className }) => {
  switch (status.toLowerCase()) {
    case 'resolved':
    case 'published':
    case 'active':
    case 'completed':
    case 'approved':
    case 'paid':
    case 'delivered':
      return <Badge variant="emerald" dot className={className}>{status.replace('_', ' ')}</Badge>;
    case 'confirmed':
    case 'shipped':
    case 'new':
      return <Badge variant="sky" dot className={className}>{status.replace('_', ' ')}</Badge>;
    case 'in_progress':
    case 'processing':
    case 'in_tailoring':
    case 'contacted':
      return <Badge variant="gold" dot className={className}>{status.replace('_', ' ')}</Badge>;
    case 'spam':
    case 'failed':
      return <Badge variant="rose" dot className={className}>{status.replace('_', ' ')}</Badge>;
    case 'draft':
    case 'pending':
    case 'refund_pending':
      return <Badge variant="amber" dot className={className}>{status.replace('_', ' ')}</Badge>;
    case 'partially_refunded':
      return <Badge variant="amber" className={className}>Partially Refunded</Badge>;
    case 'cancelled':
    case 'deactivated':
    case 'rejected':
    case 'refunded':
      return <Badge variant="rose" className={className}>{status.replace('_', ' ')}</Badge>;
    case 'super_admin':
      return <Badge variant="gold" className={className}>Super Admin</Badge>;
    case 'store_manager':
      return <Badge variant="sky" className={className}>Store Manager</Badge>;
    case 'content_editor':
      return <Badge variant="emerald" className={className}>Content Editor</Badge>;
    case 'concierge':
      return <Badge variant="amber" className={className}>Concierge</Badge>;
    default:
      return <Badge variant="muted" className={className}>{status.replace('_', ' ')}</Badge>;
  }
};

export const OrderStatusBadge: React.FC<{ status: string; size?: 'sm' | 'md'; className?: string }> = ({
  status,
  size = 'md',
  className,
}) => {
  switch (status.toUpperCase()) {
    case 'PENDING':
      return <Badge variant="amber" size={size} dot className={className}>Pending</Badge>;
    case 'CONFIRMED':
      return <Badge variant="sky" size={size} dot className={className}>Confirmed</Badge>;
    case 'PROCESSING':
      return <Badge variant="gold" size={size} dot className={className}>Processing</Badge>;
    case 'SHIPPED':
      return <Badge variant="sky" size={size} dot className={className}>Shipped</Badge>;
    case 'DELIVERED':
      return <Badge variant="emerald" size={size} dot className={className}>Delivered</Badge>;
    case 'CANCELLED':
      return <Badge variant="rose" size={size} className={className}>Cancelled</Badge>;
    case 'REFUNDED':
      return <Badge variant="muted" size={size} className={className}>Refunded</Badge>;
    default:
      return <Badge variant="muted" size={size} className={className}>{status}</Badge>;
  }
};

export const PaymentStatusBadge: React.FC<{ status: string; size?: 'sm' | 'md'; className?: string }> = ({
  status,
  size = 'md',
  className,
}) => {
  switch (status.toUpperCase()) {
    case 'PAID':
      return <Badge variant="emerald" size={size} dot className={className}>Paid</Badge>;
    case 'APPROVED':
      return <Badge variant="emerald" size={size} dot className={className}>Approved</Badge>;
    case 'PENDING':
      return <Badge variant="amber" size={size} dot className={className}>Pending</Badge>;
    case 'FAILED':
      return <Badge variant="rose" size={size} dot className={className}>Failed</Badge>;
    case 'CANCELLED':
      return <Badge variant="rose" size={size} className={className}>Cancelled</Badge>;
    case 'REFUND_PENDING':
      return <Badge variant="amber" size={size} dot className={className}>Refund Pending</Badge>;
    case 'PARTIALLY_REFUNDED':
      return <Badge variant="amber" size={size} className={className}>Partially Refunded</Badge>;
    case 'REFUNDED':
      return <Badge variant="muted" size={size} className={className}>Refunded</Badge>;
    default:
      return <Badge variant="muted" size={size} className={className}>{status}</Badge>;
  }
};
