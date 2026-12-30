import React, { useEffect } from 'react';
import { X, AlertTriangle, CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { cn } from '../domain/calculations';
import type { ToastMessage } from '../store/useAppStore';

export type BadgeTone = 'violet' | 'gold' | 'green' | 'amber' | 'red' | 'blue' | 'slate';

const BADGE_STYLES: Record<BadgeTone, string> = {
  violet: 'bg-brand-violet-100 text-brand-violet-800 border-brand-violet-200 dark:bg-brand-violet-900/40 dark:text-brand-violet-200 dark:border-brand-violet-700/50',
  gold: 'bg-brand-gold-100 text-brand-gold-800 border-brand-gold-200 dark:bg-brand-gold-900/40 dark:text-brand-gold-200 dark:border-brand-gold-700/50',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  red: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
  blue: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  slate: 'bg-graphite-100 text-graphite-700 border-graphite-200 dark:bg-graphite-800 dark:text-graphite-300 dark:border-graphite-700',
};

export function Badge({
  children,
  tone = 'slate',
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        BADGE_STYLES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'active':
    case 'paid':
    case 'resolved':
    case 'closed':
    case 'approved':
    case 'in_stock':
    case 'recorded':
    case 'simulated_sent':
      return 'green';
    case 'assigned':
    case 'scheduled':
    case 'in_progress':
    case 'posted':
    case 'reviewed':
      return 'violet';
    case 'pending_activation':
    case 'pending':
    case 'partially_paid':
    case 'on_hold':
    case 'returned':
    case 'fair':
      return 'gold';
    case 'overdue':
    case 'faulty':
    case 'suspended':
    case 'urgent':
    case 'rejected':
    case 'reversed':
    case 'void':
      return 'red';
    case 'open':
    case 'high':
      return 'amber';
    default:
      return 'slate';
  }
}

export function humanize(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'gold' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary: 'bg-brand-violet-600 text-white hover:bg-brand-violet-700 border border-brand-violet-600 shadow-sm',
    gold: 'bg-brand-gold-500 text-graphite-950 hover:bg-brand-gold-400 border border-brand-gold-500 shadow-sm',
    secondary:
      'bg-white text-graphite-800 border border-graphite-200 hover:bg-graphite-50 dark:bg-graphite-800 dark:text-graphite-100 dark:border-graphite-700 dark:hover:bg-graphite-700',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 border border-rose-600',
    ghost: 'text-graphite-600 hover:bg-graphite-100 hover:text-graphite-900 dark:text-graphite-300 dark:hover:bg-graphite-800 dark:hover:text-white',
  };
  const sizes = {
    sm: 'px-2.5 py-1 text-xs rounded-md',
    md: 'px-3.5 py-2 text-sm rounded-lg',
    lg: 'px-4 py-2.5 text-sm rounded-lg',
  };
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-violet-500/40 disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-graphite-200 bg-white shadow-sm dark:border-graphite-800 dark:bg-graphite-900',
        className
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-graphite-900 dark:text-white sm:text-2xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-0.5 text-sm text-graphite-500 dark:text-graphite-400">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-graphite-950/60 backdrop-blur-[1px]" onClick={onClose} />
      <div
        className={cn(
          'relative z-10 flex max-h-[90vh] w-full flex-col rounded-xl border border-graphite-200 bg-white shadow-xl dark:border-graphite-700 dark:bg-graphite-900',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-graphite-200 px-5 py-4 dark:border-graphite-800">
          <div>
            <h2 className="text-base font-semibold text-graphite-900 dark:text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-graphite-400 hover:bg-graphite-100 hover:text-graphite-700 dark:hover:bg-graphite-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-graphite-950/50 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-graphite-200 bg-white shadow-2xl dark:border-graphite-800 dark:bg-graphite-900">
        <div className="flex items-start justify-between gap-3 border-b border-graphite-200 px-5 py-4 dark:border-graphite-800">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-graphite-900 dark:text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-graphite-500 dark:text-graphite-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail panel"
            className="rounded-md p-1 text-graphite-400 hover:bg-graphite-100 hover:text-graphite-700 dark:hover:bg-graphite-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-graphite-700 dark:text-graphite-300">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      {children}
      {error && <span className="block text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</span>}
    </label>
  );
}

export const inputCls =
  'w-full rounded-lg border border-graphite-300 bg-white px-3 py-2 text-sm text-graphite-900 placeholder:text-graphite-400 focus:border-brand-violet-500 focus:outline-none focus:ring-2 focus:ring-brand-violet-500/20 dark:border-graphite-700 dark:bg-graphite-950 dark:text-graphite-100 dark:placeholder:text-graphite-500';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-graphite-300 bg-graphite-50/50 px-6 py-12 text-center dark:border-graphite-700 dark:bg-graphite-900/40">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-violet-100 text-brand-violet-700 dark:bg-brand-violet-900/40 dark:text-brand-violet-300">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-graphite-900 dark:text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-graphite-500 dark:text-graphite-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  const iconMap = {
    success: <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />,
    error: <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />,
    warning: <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />,
    info: <Info className="h-4 w-4 text-brand-violet-500 shrink-0" />,
  };
  return (
    <div className="no-print fixed bottom-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-start gap-2.5 rounded-xl border border-graphite-200 bg-white p-3 shadow-lg dark:border-graphite-700 dark:bg-graphite-900"
        >
          {iconMap[t.tone]}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-graphite-900 dark:text-white">{t.title}</p>
            {t.description && (
              <p className="mt-0.5 text-[11px] text-graphite-500 dark:text-graphite-400">{t.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
            className="text-graphite-400 hover:text-graphite-700 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
