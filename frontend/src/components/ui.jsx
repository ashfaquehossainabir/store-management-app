import { ChevronLeft, ChevronRight } from 'lucide-react';
import Spinner from './Spinner';
import { initials } from '../utils/initials';

/** Label + control. Wrapping the control in the label keeps them linked for screen readers. */
export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Alert({ children, tone = '', standalone = false }) {
  if (!children) return null;
  return (
    <div className={`alert ${tone}${standalone ? ' standalone' : ''}`} role={tone ? 'status' : 'alert'}>
      {children}
    </div>
  );
}

export function Badge({ tone = '', children }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

const PAYMENT_TONE = { paid: 'good', partial: 'warn', due: 'bad' };
const PAYMENT_LABEL = { paid: 'Paid', partial: 'Partial', due: 'Due' };

export function PaymentBadge({ sale }) {
  const suffix = sale.status === 'cancelled' ? ', void' : sale.status === 'refunded' ? ', refunded' : '';
  const tone = sale.status === 'cancelled' ? '' : PAYMENT_TONE[sale.paymentStatus];
  return <Badge tone={tone}>{(PAYMENT_LABEL[sale.paymentStatus] || sale.paymentStatus) + suffix}</Badge>;
}

export function Avatar({ name, small = false }) {
  return <span className={`avatar${small ? ' sm' : ''}`} aria-hidden="true">{initials(name)}</span>;
}

export function Loading() {
  return (
    <div className="loading" role="status" aria-label="Loading">
      <Spinner size={28} />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action, compact = false }) {
  return (
    <div className={`empty${compact ? ' compact' : ' card'}`}>
      {Icon && <Icon size={28} strokeWidth={1.6} />}
      <strong>{title}</strong>
      {children && <span>{children}</span>}
      {action}
    </div>
  );
}

export function IconButton({ label, icon: Icon, className = '', size = 17, ...props }) {
  return (
    <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} {...props}>
      <Icon size={size} />
    </button>
  );
}

export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <span>Page {page} of {pages}</span>
      <div>
        <button className="btn btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft size={16} /> Previous</button>
        <button className="btn btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next <ChevronRight size={16} /></button>
      </div>
    </nav>
  );
}

/** Cancel + submit row used at the bottom of every modal form. */
export function FormActions({ onCancel, busy, label = 'Save', busyLabel = 'Saving…' }) {
  return (
    <div className="modal-actions">
      <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? busyLabel : label}</button>
    </div>
  );
}
