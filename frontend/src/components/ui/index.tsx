import React from 'react';
import { clsx } from 'clsx';

// ─────────────────────────────────────────────────────────
// MetricCard
// ─────────────────────────────────────────────────────────
interface MetricCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon?: React.ReactNode;
  color?: 'green' | 'blue' | 'yellow' | 'red' | 'default';
  trend?: { value: number; label?: string };
  className?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({ label, value, sub, icon, color = 'default', trend, className }) => {
  const colorClass = {
    green: 'text-accent-primary',
    blue: 'text-accent-secondary',
    yellow: 'text-warn',
    red: 'text-danger',
    default: 'text-text-primary',
  }[color];

  const accentBorder = {
    green: 'border-t-accent-primary/70',
    blue: 'border-t-accent-secondary/70',
    yellow: 'border-t-warn/70',
    red: 'border-t-danger/70',
    default: 'border-t-border',
  }[color];

  return (
    <div className={clsx('metric-card border-t-2 p-3.5 sm:p-4 transition-all duration-200 hover:-translate-y-0.5', accentBorder, className)}>
      <div className="flex items-start justify-between mb-2">
        <span className="text-[11px] text-text-secondary font-semibold uppercase tracking-wider">{label}</span>
        {icon && <div className={clsx('p-1.5 rounded-lg bg-bg-secondary border border-border/60', colorClass)}>{icon}</div>}
      </div>
      <div className={clsx('text-xl sm:text-2xl font-bold tabular-nums tracking-tight', colorClass)}>{value}</div>
      {sub && <div className="text-xs text-text-secondary mt-1">{sub}</div>}
      {trend && (
        <div className={clsx('text-xs mt-1 font-medium', trend.value >= 0 ? 'text-accent-primary' : 'text-danger')}>
          {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}% {trend.label || 'vs last month'}
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────
// Badge
// ─────────────────────────────────────────────────────────
interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'muted';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'muted', className }) => {
  return (
    <span className={clsx(`badge-${variant}`, className)}>
      {children}
    </span>
  );
};

// ─────────────────────────────────────────────────────────
// Button
// ─────────────────────────────────────────────────────────
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children, variant = 'primary', size = 'md', loading, icon, className, disabled, ...props
}) => {
  const baseClass = `btn-${variant}`;
  const sizeClass = size === 'sm' ? 'text-xs px-3 py-1.5' : size === 'lg' ? 'text-base px-6 py-3' : '';
  return (
    <button
      className={clsx(baseClass, sizeClass, 'flex items-center gap-2 justify-center', className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : icon}
      {children}
    </button>
  );
};

// ─────────────────────────────────────────────────────────
// Skeleton
// ─────────────────────────────────────────────────────────
interface SkeletonProps {
  className?: string;
  lines?: number;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className, lines = 1 }) => {
  if (lines > 1) {
    return (
      <div className="space-y-2">
        {Array.from({ length: lines }).map((_, i) => (
          <div key={i} className={clsx('animate-pulse bg-bg-elevated rounded', i === lines - 1 ? 'w-3/4' : 'w-full h-4', className)} />
        ))}
      </div>
    );
  }
  return <div className={clsx('animate-pulse bg-bg-elevated rounded', className)} />;
};

// ─────────────────────────────────────────────────────────
// EmptyState
// ─────────────────────────────────────────────────────────
interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-16 text-center">
    {icon && <div className="text-text-secondary mb-4 opacity-50">{icon}</div>}
    <h3 className="text-base font-medium text-text-secondary mb-1">{title}</h3>
    {description && <p className="text-sm text-text-secondary opacity-70 mb-4 max-w-xs">{description}</p>}
    {action}
  </div>
);

// ─────────────────────────────────────────────────────────
// Modal
// ─────────────────────────────────────────────────────────
interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export const Modal: React.FC<ModalProps> = ({ open, onClose, title, children, size = 'md' }) => {
  if (!open) return null;
  const sizeClass = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black bg-opacity-65 backdrop-blur-sm" />
      <div
        className={clsx('relative w-full bg-bg-panel border border-border rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto', sizeClass)}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-border sticky top-0 bg-bg-panel rounded-t-2xl z-10">
          <h2 className="font-semibold text-text-primary">{title}</h2>
          <button onClick={onClose} className="btn-ghost p-2 rounded-lg" aria-label="Close modal">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-5 sm:p-6 pb-8 sm:pb-6">{children}</div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────
// Confirm Dialog
// ─────────────────────────────────────────────────────────
interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmVariant?: 'primary' | 'danger';
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', confirmVariant = 'danger'
}) => (
  <Modal open={open} onClose={onClose} title={title} size="sm">
    <p className="text-sm text-text-secondary mb-6">{message}</p>
    <div className="flex gap-3 justify-end">
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button variant={confirmVariant} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button>
    </div>
  </Modal>
);

// ─────────────────────────────────────────────────────────
// FormField
// ─────────────────────────────────────────────────────────
interface FormFieldProps {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
}

export const FormField: React.FC<FormFieldProps> = ({ label, error, required, children, hint }) => (
  <div>
    <label className="form-label">
      {label} {required && <span className="text-danger">*</span>}
    </label>
    {children}
    {hint && !error && <p className="text-xs text-text-secondary mt-1">{hint}</p>}
    {error && <p className="form-error">{error}</p>}
  </div>
);

// ─────────────────────────────────────────────────────────
// Select
// ─────────────────────────────────────────────────────────
interface SelectOption { value: string; label: string }
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  placeholder?: string;
}

export const Select: React.FC<SelectProps> = ({ options, placeholder, className, ...props }) => (
  <select className={clsx('form-input', className)} {...props}>
    {placeholder && <option value="">{placeholder}</option>}
    {options.map((o) => (
      <option key={o.value} value={o.value}>{o.label}</option>
    ))}
  </select>
);

// ─────────────────────────────────────────────────────────
// Input
// ─────────────────────────────────────────────────────────
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  prefix?: string;
  suffix?: string;
}

export const Input: React.FC<InputProps> = ({ prefix, suffix, className, ...props }) => {
  if (prefix || suffix) {
    return (
      <div className="relative flex items-center">
        {prefix && <span className="absolute left-3 text-text-secondary text-sm pointer-events-none">{prefix}</span>}
        <input
          className={clsx('form-input', prefix && 'pl-7', suffix && 'pr-10', className)}
          {...props}
        />
        {suffix && <span className="absolute right-3 text-text-secondary text-sm pointer-events-none">{suffix}</span>}
      </div>
    );
  }
  return <input className={clsx('form-input', className)} {...props} />;
};

// ─────────────────────────────────────────────────────────
// ReminderStatusBadge
// ─────────────────────────────────────────────────────────
export const ReminderStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
    upcoming: { label: 'Upcoming', variant: 'info' },
    due_soon: { label: 'Due Soon', variant: 'warning' },
    overdue: { label: 'Overdue', variant: 'danger' },
    completed: { label: 'Completed', variant: 'success' },
  };
  const cfg = map[status] || { label: status, variant: 'muted' };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
};

// ─────────────────────────────────────────────────────────
// SectionHeader
// ─────────────────────────────────────────────────────────
interface SectionHeaderProps {
  title: string;
  action?: React.ReactNode;
  className?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, action, className }) => (
  <div className={clsx('flex items-center justify-between mb-4', className)}>
    <h2 className="section-title">{title}</h2>
    {action}
  </div>
);
