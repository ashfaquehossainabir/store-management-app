import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, Download, Trash2, FileDown } from 'lucide-react';
import PageShell from '../components/PageShell';
import SearchInput from '../components/SearchInput';
import ConfirmModal from '../components/ConfirmModal';
import { Alert, EmptyState, IconButton, Loading, Pagination, PaymentBadge } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatMoney } from '../utils/currency';
import { downloadBlob } from '../utils/download';
import { exportToCSV } from '../utils/csv';

const FILTERS = [['', 'All'], ['paid', 'Paid'], ['partial', 'Partial'], ['due', 'Due']];

export default function Invoices() {
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'manager';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [paymentStatus, setPaymentStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [symbol, setSymbol] = useState('$');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/settings').then((res) => setSymbol(res.data.currencySymbol || '$'));
  }, []);

  const load = () => {
    setLoading(true);
    api
      .get('/sales', { params: { search: debouncedSearch, paymentStatus, from: from || undefined, to: to || undefined, page, limit: 15 } })
      .then((res) => {
        setItems(res.data.items);
        setPages(res.data.pages || 1);
      })
      .finally(() => setLoading(false));
  };
  useEffect(load, [debouncedSearch, paymentStatus, from, to, page]);
  useEffect(() => setPage(1), [debouncedSearch, paymentStatus, from, to]);

  const downloadPdf = (sale) => downloadBlob(api.get(`/sales/${sale._id}/pdf`, { responseType: 'blob' }), `${sale.invoiceNumber}.pdf`);

  const exportCsv = async () => {
    const res = await api.get('/sales', { params: { search: debouncedSearch, paymentStatus, from: from || undefined, to: to || undefined, export: 'true' } });
    exportToCSV(
      'invoices.csv',
      res.data.items.map((s) => ({
        Invoice: s.invoiceNumber,
        Customer: s.customerName,
        Date: new Date(s.createdAt).toLocaleDateString(),
        Status: s.status,
        'Payment Status': s.paymentStatus,
        Total: s.total,
        'Amount Paid': s.amountPaid,
        Due: s.dueAmount,
        Refunded: s.refundedAmount || 0,
        Cashier: s.cashierName,
      }))
    );
  };

  const confirmDelete = async () => {
    setBusy(true);
    setError('');
    try {
      await api.delete(`/sales/${deleting._id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete invoice');
      setDeleting(null);
    } finally { setBusy(false); }
  };

  return (
    <PageShell
      title="Invoices"
      subtitle="Every sale, with a downloadable PDF receipt."
      actions={<button className="btn" onClick={exportCsv}><FileDown size={17} /> Export CSV</button>}
    >
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search invoice or customer…" />
        <div className="segmented" role="group" aria-label="Payment status">
          {FILTERS.map(([value, label]) => (
            <button key={label} type="button" aria-pressed={paymentStatus === value} onClick={() => setPaymentStatus(value)}>{label}</button>
          ))}
        </div>
        <div className="date-range">
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
          <span className="subtle">to</span>
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        </div>
      </div>

      {error && !deleting && <Alert standalone>{error}</Alert>}

      {loading && items.length === 0 ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={Receipt} title="No invoices found">{search || paymentStatus || from || to ? 'Try a different search or filter.' : 'Completed sales appear here.'}</EmptyState>
      ) : (
        <>
          <div className={`table-wrap${loading ? ' is-refreshing' : ''}`}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Payment</th>
                  <th className="num">Total</th>
                  <th className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s._id}>
                    <td className="cell-main"><Link to={`/invoices/${s._id}`} className="link">{s.invoiceNumber}</Link></td>
                    <td data-label="Customer">{s.customerName}</td>
                    <td className="muted nowrap" data-label="Date">{new Date(s.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</td>
                    <td className="cell-status"><PaymentBadge sale={s} /></td>
                    <td className="num strong" data-label="Total">{formatMoney(s.total, symbol)}</td>
                    <td className="cell-actions">
                      <div className="row-actions">
                        <IconButton label={`Download PDF of ${s.invoiceNumber}`} icon={Download} onClick={() => downloadPdf(s)} />
                        {canManage && <IconButton label={`Delete ${s.invoiceNumber}`} icon={Trash2} className="danger" onClick={() => setDeleting(s)} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}

      {deleting && (
        <ConfirmModal
          title="Delete this invoice?"
          message={
            deleting.status === 'cancelled'
              ? `This will permanently delete "${deleting.invoiceNumber}". This cannot be undone.`
              : `This will permanently delete "${deleting.invoiceNumber}" and restock its items back into inventory. This cannot be undone.`
          }
          confirmLabel="Delete invoice"
          busy={busy}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </PageShell>
  );
}
