import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Users, Wallet } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import SearchInput from '../components/SearchInput';
import { Alert, Avatar, EmptyState, Field, FormActions, IconButton, Loading } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatMoney } from '../utils/currency';

const emptyForm = { name: '', phone: '', email: '', address: '', notes: '' };

export default function Customers() {
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'manager';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [symbol, setSymbol] = useState('$');

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [ledgerFor, setLedgerFor] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState('');

  useEffect(() => {
    api.get('/settings').then((res) => setSymbol(res.data.currencySymbol || '$'));
  }, []);

  const load = () => {
    setLoading(true);
    api.get('/customers', { params: { search: debouncedSearch } }).then((res) => setItems(res.data)).finally(() => setLoading(false));
  };
  useEffect(load, [debouncedSearch]);

  const openNew = () => { setEditing(null); setForm(emptyForm); setError(''); setShowForm(true); };
  const openEdit = (c) => { setEditing(c); setForm({ name: c.name, phone: c.phone || '', email: c.email || '', address: c.address || '', notes: c.notes || '' }); setError(''); setShowForm(true); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing) await api.put(`/customers/${editing._id}`, form);
      else await api.post('/customers', form);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally { setBusy(false); }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await api.delete(`/customers/${deleting._id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete customer');
      setDeleting(null);
    } finally { setBusy(false); }
  };

  const openLedger = (c) => {
    setLedgerFor(c);
    setPayAmount('');
    setPayNote('');
    setPayError('');
    setLedgerLoading(true);
    api.get(`/customers/${c._id}/ledger`).then((res) => setLedger(res.data)).finally(() => setLedgerLoading(false));
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    setPayBusy(true);
    setPayError('');
    try {
      await api.post(`/customers/${ledgerFor._id}/payments`, { amount: Number(payAmount), note: payNote });
      const res = await api.get(`/customers/${ledgerFor._id}/ledger`);
      setLedger(res.data);
      setPayAmount('');
      setPayNote('');
      load();
    } catch (err) {
      setPayError(err.response?.data?.message || 'Could not record payment');
    } finally { setPayBusy(false); }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <PageShell
      title="Customers"
      subtitle="Keep track of who's buying from your store."
      actions={canManage && <button className="btn btn-primary" onClick={openNew}><Plus size={17} /> New customer</button>}
    >
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search name, phone or email…" /></div>

      {error && !showForm && <Alert standalone>{error}</Alert>}

      {loading && items.length === 0 ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={Users} title="No customers found">{search ? 'Try a different search.' : 'Customers you add will show up here.'}</EmptyState>
      ) : (
        <div className={`table-wrap${loading ? ' is-refreshing' : ''}`}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th className="num">Orders</th>
                <th className="num">Total spent</th>
                {canManage && <th className="num">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c._id}>
                  <td className="cell-main">
                    <div className="person"><Avatar name={c.name} /><div>{c.name}{c.email && <div className="cell-sub">{c.email}</div>}</div></div>
                  </td>
                  <td className={`muted nowrap${c.phone ? '' : ' is-empty'}`} data-label="Phone">{c.phone || 'Not added'}</td>
                  <td className="num" data-label="Orders">{c.totalPurchases}</td>
                  <td className="num strong" data-label="Total spent">{formatMoney(c.totalSpent, symbol)}</td>
                  {canManage && (
                    <td className="cell-actions">
                      <div className="row-actions">
                        <IconButton label={`Balance and payments for ${c.name}`} icon={Wallet} onClick={() => openLedger(c)} />
                        <IconButton label={`Edit ${c.name}`} icon={Pencil} onClick={() => openEdit(c)} />
                        <IconButton label={`Delete ${c.name}`} icon={Trash2} className="danger" onClick={() => setDeleting(c)} />
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <Modal title={editing ? 'Edit customer' : 'New customer'} onClose={() => setShowForm(false)} width={500}>
          <form onSubmit={submit} className="stack">
            <Field label="Name"><input value={form.name} onChange={set('name')} required autoFocus /></Field>
            <div className="grid-2">
              <Field label="Phone"><input type="tel" value={form.phone} onChange={set('phone')} /></Field>
              <Field label="Email"><input type="email" value={form.email} onChange={set('email')} /></Field>
            </div>
            <Field label="Address"><input value={form.address} onChange={set('address')} /></Field>
            <Field label="Notes"><textarea rows={2} value={form.notes} onChange={set('notes')} /></Field>
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setShowForm(false)} label={editing ? 'Save changes' : 'Add customer'} />
          </form>
        </Modal>
      )}

      {deleting && (
        <ConfirmModal title="Delete customer?" message={`This will permanently delete "${deleting.name}".`} confirmLabel="Delete customer" busy={busy} onConfirm={confirmDelete} onClose={() => setDeleting(null)} />
      )}

      {ledgerFor && (
        <Modal title={ledgerFor.name} onClose={() => setLedgerFor(null)} width={500}>
          {ledgerLoading || !ledger ? (
            <Loading />
          ) : (
            <div className="stack">
              <div className="balance">
                <span>Total due</span>
                <strong className={ledger.totalDue > 0 ? 'text-bad' : 'text-good'}>{formatMoney(ledger.totalDue, symbol)}</strong>
              </div>

              {ledger.dueSales.length > 0 && (
                <div>
                  <h3 className="section-label">Outstanding invoices</h3>
                  <ul className="line-list">
                    {ledger.dueSales.map((s) => (
                      <li key={s._id}>
                        <Link className="link" to={`/invoices/${s._id}`}>{s.invoiceNumber}</Link>
                        <span className="muted">{new Date(s.createdAt).toLocaleDateString()}</span>
                        <span className="num strong">{formatMoney(s.dueAmount, symbol)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {canManage && ledger.totalDue > 0 && (
                <form onSubmit={submitPayment} className="stack inset">
                  <div className="grid-2">
                    <Field label={`Payment amount (${symbol})`}>
                      <input type="number" inputMode="decimal" min="0" step="0.01" max={ledger.totalDue} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
                    </Field>
                    <Field label="Note (optional)"><input value={payNote} onChange={(e) => setPayNote(e.target.value)} /></Field>
                  </div>
                  <Alert>{payError}</Alert>
                  <button type="submit" className="btn btn-primary btn-block" disabled={payBusy}>{payBusy ? 'Saving…' : 'Record payment'}</button>
                </form>
              )}

              {ledger.payments.length > 0 && (
                <div>
                  <h3 className="section-label">Payment history</h3>
                  <ul className="line-list">
                    {ledger.payments.map((p) => (
                      <li key={p._id}>
                        <span>{new Date(p.createdAt).toLocaleDateString()}</span>
                        <span className="muted">{p.note}</span>
                        <span className="num strong text-good">{formatMoney(p.amount, symbol)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </Modal>
      )}
    </PageShell>
  );
}
