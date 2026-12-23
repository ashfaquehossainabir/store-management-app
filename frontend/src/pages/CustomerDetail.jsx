import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Banknote, Mail, MapPin, Phone, Receipt, UserX } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import { toast } from '../components/Toaster';
import { Alert, EmptyState, Field, FormActions, Loading, PaymentBadge } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { formatDate } from '../utils/date';
import { MONEY_METHODS, paymentLabel } from '../utils/payments';

export default function CustomerDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { money, symbol } = useSettings();
  const canManage = user?.role !== 'cashier';
  const [data, setData] = useState(null);
  const [missing, setMissing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [form, setForm] = useState({ amount: '', method: 'cash', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => api.get(`/customers/${id}/ledger`).then((res) => setData(res.data)).catch(() => setMissing(true));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setData(null); setMissing(false); load(); }, [id]);

  const back = <Link to="/customers" className="btn"><ArrowLeft size={17} /> Customers</Link>;
  if (missing) return <PageShell title="Customer" actions={back}><EmptyState icon={UserX} title="Customer not found">They may have been deleted.</EmptyState></PageShell>;
  if (!data) return <PageShell title="Customer" actions={back}><Loading /></PageShell>;

  const { customer, sales, payments, totalDue, dueSales, favourites } = data;
  const contact = [[Phone, customer.phone, `tel:${customer.phone}`], [Mail, customer.email, `mailto:${customer.email}`], [MapPin, customer.address]].filter((c) => c[1]);

  const openPay = () => { setForm({ amount: totalDue.toFixed(2), method: 'cash', note: '' }); setError(''); setPaying(true); };
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post(`/customers/${id}/payments`, { ...form, amount: Math.min(Number(form.amount), totalDue) });
      setPaying(false);
      toast('Payment recorded');
      window.dispatchEvent(new Event('sf-register-changed'));
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not record payment');
    } finally { setBusy(false); }
  };
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <PageShell
      title={customer.name}
      subtitle={`Customer since ${formatDate(customer.createdAt)}`}
      actions={<>{back}{canManage && totalDue > 0 && <button className="btn btn-primary" onClick={openPay}><Banknote size={17} /> Record payment</button>}</>}
    >
      <section className="card figures figures-3" aria-label="Summary">
        <div className="figure"><span className="figure-label">Balance due</span><strong className={totalDue > 0 ? 'text-bad' : 'text-good'}>{money(totalDue)}</strong><span className="figure-sub">{totalDue > 0 ? `Across ${dueSales.length} invoice${dueSales.length === 1 ? '' : 's'}` : 'Nothing owed'}</span></div>
        <div className="figure"><span className="figure-label">Total spent</span><strong>{money(customer.totalSpent)}</strong><span className="figure-sub">{customer.totalPurchases} order{customer.totalPurchases === 1 ? '' : 's'}</span></div>
        <div className="figure"><span className="figure-label">Average order</span><strong>{money(customer.totalPurchases ? customer.totalSpent / customer.totalPurchases : 0)}</strong><span className="figure-sub">{sales[0] ? `Last visit ${formatDate(sales[0].createdAt)}` : 'No visits yet'}</span></div>
      </section>

      <div className="detail-grid">
        <section className="card panel-table">
          <div className="panel-head"><h2>Invoices</h2>{sales.length === 50 && <span className="muted">Latest 50</span>}</div>
          {sales.length === 0 ? <EmptyState compact icon={Receipt} title="No purchases yet" /> : (
            <div className="table-wrap">
              <table className="mini-table">
                <thead><tr><th>Invoice</th><th>Payment</th><th className="num">Due</th><th className="num">Total</th></tr></thead>
                <tbody>
                  {sales.map((s) => (
                    <tr key={s._id}>
                      <td><Link to={`/invoices/${s._id}`} className="link">{s.invoiceNumber}</Link><div className="cell-sub">{formatDate(s.createdAt)}</div></td>
                      <td><PaymentBadge sale={s} /></td>
                      <td className={`num${s.dueAmount > 0 && s.status !== 'cancelled' ? ' text-bad strong' : ' subtle'}`}>{money(s.status === 'cancelled' ? 0 : s.dueAmount)}</td>
                      <td className="num strong">{money(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="dash-stack">
          <section className="card panel">
            <div className="panel-head"><h2>Contact</h2></div>
            {contact.length === 0 ? <p className="muted">No contact details added.</p> : (
              <ul className="contact">{contact.map(([Icon, text, href]) => <li key={text}><Icon size={17} strokeWidth={1.8} />{href ? <a href={href} className="link">{text}</a> : <span>{text}</span>}</li>)}</ul>
            )}
            {customer.notes && <p className="muted contact-note">{customer.notes}</p>}
          </section>
          {favourites.length > 0 && (
            <section className="card panel">
              <div className="panel-head"><h2>Buys most</h2></div>
              <ul className="line-list">{favourites.map((f) => <li key={f._id}><div>{f._id}</div><span className="num strong">{f.quantity}</span></li>)}</ul>
            </section>
          )}
          {payments.length > 0 && (
            <section className="card panel">
              <div className="panel-head"><h2>Payments received</h2></div>
              <ul className="line-list">
                {payments.map((p) => (
                  <li key={p._id}>
                    <div>{formatDate(p.createdAt)}<div className="cell-sub">{paymentLabel(p.method || 'cash')}{p.note ? `, ${p.note}` : ''}</div></div>
                    <span className="num strong text-good">{money(p.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {paying && (
        <Modal title="Record payment" onClose={() => setPaying(false)} width={420}>
          <form onSubmit={submit} className="stack">
            <div className="summary-line"><span>Balance due</span><b>{money(totalDue)}</b></div>
            <div className="grid-2 keep-2">
              <Field label={`Amount (${symbol})`}><input type="number" inputMode="decimal" min="0.01" step="0.01" max={totalDue.toFixed(2)} value={form.amount} onChange={set('amount')} required autoFocus /></Field>
              <Field label="Paid by"><select value={form.method} onChange={set('method')}>{MONEY_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></Field>
            </div>
            <Field label="Note (optional)"><input value={form.note} onChange={set('note')} /></Field>
            <p className="field-hint">Oldest invoices are paid off first.</p>
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setPaying(false)} label="Save payment" />
          </form>
        </Modal>
      )}
    </PageShell>
  );
}
