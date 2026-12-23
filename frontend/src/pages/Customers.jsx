import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, Users } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import SearchInput from '../components/SearchInput';
import { Alert, Avatar, EmptyState, Field, FormActions, IconButton, Loading } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { useSettings } from '../hooks/useSettings';

const emptyForm = { name: '', phone: '', email: '', address: '', notes: '' };

export default function Customers() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManage = user?.role === 'admin' || user?.role === 'manager';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const { money } = useSettings();
  const [owing, setOwing] = useState(searchParams.get('owing') === '1');

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/customers', { params: { search: debouncedSearch, owing: owing || undefined } }).then((res) => setItems(res.data)).finally(() => setLoading(false));
  };
  useEffect(load, [debouncedSearch, owing]);

  const openNew = () => { setEditing(null); setForm(emptyForm); setError(''); setShowForm(true); };
  const openEdit = (c) => { setEditing(c); setForm({ name: c.name, phone: c.phone || '', email: c.email || '', address: c.address || '', notes: c.notes || '' }); setError(''); setShowForm(true); };

  useEffect(() => {
    if (![...searchParams.keys()].length) return;
    if (searchParams.get('owing') === '1') setOwing(true);
    if (searchParams.get('new') === '1' && canManage) openNew();
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, canManage]);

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

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <PageShell
      title="Customers"
      subtitle="Keep track of who's buying from your store."
      actions={canManage && <button className="btn btn-primary" onClick={openNew}><Plus size={17} /> New customer</button>}
    >
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search name, phone or email…" />
        <div className="segmented" role="group" aria-label="Show">
          <button type="button" aria-pressed={!owing} onClick={() => setOwing(false)}>Everyone</button>
          <button type="button" aria-pressed={owing} onClick={() => setOwing(true)}>Owes money</button>
        </div>
      </div>

      {error && !showForm && <Alert standalone>{error}</Alert>}

      {loading && items.length === 0 ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={Users} title={owing && !search ? 'Nobody owes you money' : 'No customers found'}>{search ? 'Try a different search.' : owing ? 'Every invoice is paid up.' : 'Customers you add will show up here.'}</EmptyState>
      ) : (
        <div className={`table-wrap${loading ? ' is-refreshing' : ''}`}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th className="num">Orders</th>
                <th className="num">Total spent</th>
                <th className="num">Balance due</th>
                {canManage && <th className="num">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c._id}>
                  <td className="cell-main">
                    <div className="person"><Avatar name={c.name} /><div><Link to={`/customers/${c._id}`} className="name-link">{c.name}</Link>{c.email && <div className="cell-sub">{c.email}</div>}</div></div>
                  </td>
                  <td className={`muted nowrap${c.phone ? '' : ' is-empty'}`} data-label="Phone">{c.phone || 'Not added'}</td>
                  <td className="num" data-label="Orders">{c.totalPurchases}</td>
                  <td className="num strong" data-label="Total spent">{money(c.totalSpent)}</td>
                  <td className={`num${c.due > 0 ? ' strong text-bad' : ' subtle'}`} data-label="Balance due">{money(c.due)}</td>
                  {canManage && (
                    <td className="cell-actions">
                      <div className="row-actions">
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

    </PageShell>
  );
}
