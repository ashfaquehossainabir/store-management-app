import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Download, ArrowLeft, Ban, Banknote, Trash2, RotateCcw, Printer } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import Receipt from '../components/Receipt';
import { toast } from '../components/Toaster';
import { Alert, Field, FormActions, Loading, PaymentBadge } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { MONEY_METHODS } from '../utils/payments';
import { formatMoney } from '../utils/currency';
import { downloadBlob } from '../utils/download';

export default function InvoiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'manager';
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [symbol, setSymbol] = useState('$');
  const [store, setStore] = useState(null);
  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [showVoidConfirm, setShowVoidConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundQtys, setRefundQtys] = useState({});
  const [refundReason, setRefundReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get(`/sales/${id}`).then((res) => { setSale(res.data); setPayAmount(res.data.dueAmount.toFixed(2)); }).finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    api.get('/settings').then((res) => { setSymbol(res.data.currencySymbol || '$'); setStore(res.data); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const downloadPdf = () => downloadBlob(api.get(`/sales/${id}/pdf`, { responseType: 'blob' }), `${sale.invoiceNumber}.pdf`);

  const printReceipt = () => window.print();

  const submitPayment = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.patch(`/sales/${id}/payment`, { amountPaid: Math.min(sale.amountPaid + Number(payAmount), sale.total), method: payMethod });
      setSale(res.data);
      setPayAmount(res.data.dueAmount.toFixed(2));
      setShowPayModal(false);
      toast('Payment recorded');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update payment');
    } finally { setBusy(false); }
  };

  const voidInvoice = async () => {
    setBusy(true);
    try {
      const res = await api.patch(`/sales/${id}/void`);
      setSale(res.data);
      setShowVoidConfirm(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not void invoice');
      setShowVoidConfirm(false);
    } finally { setBusy(false); }
  };

  const deleteInvoice = async () => {
    setBusy(true);
    try {
      await api.delete(`/sales/${id}`);
      navigate('/invoices');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete invoice');
      setShowDeleteConfirm(false);
      setBusy(false);
    }
  };

  const openRefundModal = () => {
    setRefundQtys({});
    setRefundReason('');
    setError('');
    setShowRefundModal(true);
  };

  const submitRefund = async (e) => {
    e.preventDefault();
    const lines = Object.entries(refundQtys)
      .map(([index, quantity]) => ({ index: Number(index), quantity: Number(quantity) }))
      .filter((l) => l.quantity > 0);
    if (lines.length === 0) {
      setError('Enter a quantity to refund for at least one item');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`/sales/${id}/refund`, { lines, reason: refundReason });
      setSale(res.data);
      setShowRefundModal(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not process refund');
    } finally { setBusy(false); }
  };

  if (loading || !sale) {
    return (
      <PageShell title="Invoice">
        <Loading />
      </PageShell>
    );
  }


  const money = (n) => formatMoney(n, symbol);
  const formatDate = (d) => new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <PageShell
      title={sale.invoiceNumber}
      subtitle={formatDate(sale.createdAt)}
      actions={
        <>
          <Link to="/invoices" className="btn"><ArrowLeft size={17} /> Invoices</Link>
          <button className="btn" onClick={printReceipt}><Printer size={17} /> Print receipt</button>
          <button className="btn btn-primary" onClick={downloadPdf}><Download size={17} /> Download PDF</button>
        </>
      }
    >
      <div className="invoice">
        <article className="card invoice-doc">
          <div className="invoice-top">
            <div>
              <div className="muted">Billed to</div>
              <div className="invoice-customer">{sale.customer ? <Link to={`/customers/${sale.customer}`}>{sale.customerName}</Link> : sale.customerName}</div>
              {sale.customerPhone && <div className="muted mono">{sale.customerPhone}</div>}
            </div>
            <PaymentBadge sale={sale} />
          </div>

          <div className="invoice-items table-wrap">
            <table className="mini-table">
              <thead><tr><th>Item</th><th className="num">Price</th><th className="num">Qty</th><th className="num">Total</th></tr></thead>
              <tbody>
                {sale.items.map((it, i) => (
                  <tr key={i}>
                    <td><span className="strong">{it.name}</span><div className="cell-sub">{it.sku}</div></td>
                    <td className="num">{money(it.price)}</td>
                    <td className="num">{it.quantity}{it.refundedQuantity > 0 && <div className="small text-warn">{it.refundedQuantity} refunded</div>}</td>
                    <td className="num strong">{money(it.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="totals">
            <div><dt>Subtotal</dt><dd>{money(sale.subtotal)}</dd></div>
            {sale.discount > 0 && <div><dt>Discount</dt><dd>-{money(sale.discount)}</dd></div>}
            {sale.tax > 0 && <div><dt>Tax ({sale.taxRate}%)</dt><dd>{money(sale.tax)}</dd></div>}
            <div className="totals-main"><dt>Total</dt><dd>{money(sale.total)}</dd></div>
            <div><dt>Amount paid</dt><dd>{money(sale.amountPaid)}</dd></div>
            {sale.amountPaid - sale.total > 0.004 && <div><dt>Change given</dt><dd>{money(sale.amountPaid - sale.total)}</dd></div>}
            {sale.refundedAmount > 0 && <div className="text-warn"><dt>Refunded</dt><dd>-{money(sale.refundedAmount)}</dd></div>}
            {sale.dueAmount > 0 && <div className="text-bad strong"><dt>Balance due</dt><dd>{money(sale.dueAmount)}</dd></div>}
          </dl>

          {sale.notes && <p className="invoice-block muted"><strong>Notes: </strong>{sale.notes}</p>}

          {sale.refunds?.length > 0 && (
            <div className="invoice-block">
              <h2 className="section-label">Refund history</h2>
              <ul className="line-list">
                {sale.refunds.map((r, i) => (
                  <li key={i}>
                    <div>
                      {r.items.map((it) => `${it.quantity} × ${it.name}`).join(', ')}
                      <div className="cell-sub">{r.reason ? `${r.reason}. ` : ''}{formatDate(r.createdAt)} by {r.refundedByName}</div>
                    </div>
                    <span className="num strong text-warn nowrap">-{money(r.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>

        <aside className="card panel invoice-side">
          <dl className="facts">
            <div><dt>Payment method</dt><dd className="capitalize">{sale.paymentMethod.replace('-', ' ')}</dd></div>
            <div><dt>Cashier</dt><dd>{sale.cashierName}</dd></div>
            <div><dt>Items</dt><dd>{sale.items.length}</dd></div>
          </dl>

          {!showRefundModal && !showPayModal && <Alert>{error}</Alert>}

          {canManage && (
            <div className="invoice-actions">
              {sale.status !== 'cancelled' && (
                <>
                  {sale.dueAmount > 0 && <button className="btn btn-primary" onClick={() => setShowPayModal(true)}><Banknote size={17} /> Record payment</button>}
                  {sale.status !== 'refunded' && <button className="btn" onClick={openRefundModal}><RotateCcw size={17} /> Refund items</button>}
                  <button className="btn btn-danger-quiet" onClick={() => setShowVoidConfirm(true)}><Ban size={17} /> Void invoice</button>
                </>
              )}
              <button className="btn btn-danger-quiet" onClick={() => setShowDeleteConfirm(true)}><Trash2 size={17} /> Delete invoice</button>
            </div>
          )}
        </aside>
      </div>

      {store && <Receipt sale={sale} store={store} />}

      {showPayModal && (
        <Modal title="Record payment" onClose={() => setShowPayModal(false)} width={400}>
          <form onSubmit={submitPayment} className="stack">
            <div className="summary-line"><span>Balance due</span><b>{money(sale.dueAmount)}</b></div>
            <div className="grid-2 keep-2">
              <Field label={`Amount received (${symbol})`}>
                <input type="number" inputMode="decimal" min="0.01" step="0.01" max={sale.dueAmount.toFixed(2)} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required autoFocus />
              </Field>
              <Field label="Paid by"><select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>{MONEY_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></Field>
            </div>
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setShowPayModal(false)} label="Save payment" />
          </form>
        </Modal>
      )}

      {showRefundModal && (
        <Modal title="Refund items" onClose={() => setShowRefundModal(false)} width={500}>
          <form onSubmit={submitRefund} className="stack">
            <ul className="line-list">
              {sale.items.map((it, i) => {
                const available = it.quantity - (it.refundedQuantity || 0);
                if (available <= 0) return null;
                return (
                  <li key={i}>
                    <div>
                      <span className="strong">{it.name}</span>
                      <div className="cell-sub">{available} refundable at {money(it.price)} each</div>
                    </div>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max={available}
                      className="qty-input"
                      aria-label={`Quantity of ${it.name} to refund`}
                      value={refundQtys[i] || ''}
                      onChange={(e) => {
                        const v = Math.max(0, Math.min(available, Number(e.target.value) || 0));
                        setRefundQtys((prev) => ({ ...prev, [i]: v }));
                      }}
                      placeholder="0"
                    />
                  </li>
                );
              })}
            </ul>
            <Field label="Reason (optional)"><input value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Damaged, changed mind…" /></Field>
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setShowRefundModal(false)} label="Process refund" busyLabel="Processing…" />
          </form>
        </Modal>
      )}

      {showVoidConfirm && (
        <ConfirmModal
          title="Void this invoice?"
          message="This restocks all sold items and marks the invoice as cancelled. This cannot be undone."
          confirmLabel="Void invoice"
          busy={busy}
          onConfirm={voidInvoice}
          onClose={() => setShowVoidConfirm(false)}
        />
      )}

      {showDeleteConfirm && (
        <ConfirmModal
          title="Delete this invoice?"
          message={
            sale.status === 'cancelled'
              ? `This will permanently delete "${sale.invoiceNumber}". This cannot be undone.`
              : `This will permanently delete "${sale.invoiceNumber}" and restock its items back into inventory. This cannot be undone.`
          }
          confirmLabel="Delete invoice"
          busy={busy}
          onConfirm={deleteInvoice}
          onClose={() => setShowDeleteConfirm(false)}
        />
      )}
    </PageShell>
  );
}
