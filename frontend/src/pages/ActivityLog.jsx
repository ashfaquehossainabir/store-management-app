import { useEffect, useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import PageShell from '../components/PageShell';
import ConfirmModal from '../components/ConfirmModal';
import { Badge, EmptyState, Loading, Pagination } from '../components/ui';
import api from '../api/axios';

const ACTION_LABELS = {
  login: 'Logged in',
  sale_void: 'Voided invoice',
  sale_refund: 'Refunded invoice',
  sale_delete: 'Deleted invoice',
  purchase_cancel: 'Cancelled purchase order',
  purchase_delete: 'Deleted purchase order',
  user_create: 'Created user',
  user_role_change: 'Changed user role',
  user_activate: 'Activated user',
  user_deactivate: 'Deactivated user',
  user_delete: 'Deleted user',
  register_close: 'Closed cash register',
  expense_delete: 'Deleted expense',
  product_import: 'Imported products',
  backup_download: 'Downloaded backup',
  account_email_change: 'Changed own email',
  account_password_change: 'Changed own password',
  account_delete: 'Deleted own account',
};

const ACTION_TONE = {
  login: 'good',
  sale_void: 'warn',
  sale_refund: 'warn',
  sale_delete: 'bad',
  purchase_cancel: 'warn',
  purchase_delete: 'bad',
  user_create: 'good',
  user_role_change: 'violet',
  user_activate: 'good',
  user_deactivate: 'warn',
  user_delete: 'bad',
  register_close: 'info',
  expense_delete: 'bad',
  product_import: 'info',
  backup_download: 'violet',
  account_email_change: 'violet',
  account_password_change: 'violet',
  account_delete: 'bad',
};

export default function ActivityLog() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [showDeleteAll, setShowDeleteAll] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    setLoading(true);
    api
      .get('/activity-log', { params: { action: action || undefined, page, limit: 25 } })
      .then((res) => {
        setItems(res.data.items);
        setPages(res.data.pages || 1);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, [action, page]);

  useEffect(() => setPage(1), [action]);

  const deleteAll = async () => {
    setDeleting(true);
    try {
      await api.delete('/activity-log');
      setShowDeleteAll(false);
      setPage(1);
      load();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageShell title="Activity Log" subtitle="An audit trail of sensitive actions taken across the store.">
      <div className="toolbar">
        <select value={action} onChange={(e) => setAction(e.target.value)} aria-label="Action">
          <option value="">All actions</option>
          {Object.entries(ACTION_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <button className="btn btn-danger-quiet push" onClick={() => setShowDeleteAll(true)} disabled={items.length === 0 && !loading}>
          <Trash2 size={17} /> Delete all
        </button>
      </div>

      {loading && items.length === 0 ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No activity recorded">Sign-ins, voids, refunds and user changes are logged here.</EmptyState>
      ) : (
        <>
          <div className={`table-wrap${loading ? ' is-refreshing' : ''}`}>
            <table className="data-table">
              <thead><tr><th>Item</th><th>Action</th><th>Details</th><th>By</th><th className="num">Date</th></tr></thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a._id}>
                    <td className="cell-main cell-clip">{a.entityLabel || 'No item'}</td>
                    <td className="cell-status"><Badge tone={ACTION_TONE[a.action]}>{ACTION_LABELS[a.action] || a.action}</Badge></td>
                    <td className={`muted cell-clip${a.details ? '' : ' is-empty'}`} data-label="Details">{a.details}</td>
                    <td className="muted" data-label="By">{a.userName}</td>
                    <td className="num muted" data-label="Date">{new Date(a.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}

      {showDeleteAll && (
        <ConfirmModal
          title="Delete all activity logs?"
          message="This will permanently delete the entire audit trail. This cannot be undone."
          confirmLabel="Delete all"
          busy={deleting}
          onConfirm={deleteAll}
          onClose={() => setShowDeleteAll(false)}
        />
      )}
    </PageShell>
  );
}
