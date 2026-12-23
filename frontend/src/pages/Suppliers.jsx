import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Truck } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import SearchInput from '../components/SearchInput';
import { Alert, Avatar, EmptyState, Field, FormActions, IconButton, Loading } from '../components/ui';
import api from '../api/axios';
import { useDebounce } from '../hooks/useDebounce';

const emptyForm = { name: '', contactPerson: '', phone: '', email: '', address: '', notes: '' };

export default function Suppliers() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/suppliers', { params: { search: debouncedSearch } }).then((res) => setItems(res.data)).finally(() => setLoading(false));
  };
  useEffect(load, [debouncedSearch]);

  const openNew = () => { setEditing(null); setForm(emptyForm); setError(''); setShowForm(true); };
  const openEdit = (s) => { setEditing(s); setForm({ name: s.name, contactPerson: s.contactPerson || '', phone: s.phone || '', email: s.email || '', address: s.address || '', notes: s.notes || '' }); setError(''); setShowForm(true); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing) await api.put(`/suppliers/${editing._id}`, form);
      else await api.post('/suppliers', form);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally { setBusy(false); }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await api.delete(`/suppliers/${deleting._id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete supplier');
      setDeleting(null);
    } finally { setBusy(false); }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <PageShell
      title="Suppliers"
      subtitle="Vendors you purchase stock from."
      actions={<button className="btn btn-primary" onClick={openNew}><Plus size={17} /> New supplier</button>}
    >
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search name, contact or phone…" /></div>

      {error && !showForm && <Alert standalone>{error}</Alert>}

      {loading && items.length === 0 ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={Truck} title="No suppliers found">{search ? 'Try a different search.' : 'Add a supplier to start ordering stock.'}</EmptyState>
      ) : (
        <div className={`table-wrap${loading ? ' is-refreshing' : ''}`}>
          <table className="data-table">
            <thead><tr><th>Supplier</th><th>Contact person</th><th>Phone</th><th className="num">Actions</th></tr></thead>
            <tbody>
              {items.map((s) => (
                <tr key={s._id}>
                  <td className="cell-main">
                    <div className="person"><Avatar name={s.name} /><div>{s.name}{s.email && <div className="cell-sub">{s.email}</div>}</div></div>
                  </td>
                  <td className={`muted${s.contactPerson ? '' : ' is-empty'}`} data-label="Contact">{s.contactPerson || 'Not added'}</td>
                  <td className={`muted nowrap${s.phone ? '' : ' is-empty'}`} data-label="Phone">{s.phone || 'Not added'}</td>
                  <td className="cell-actions">
                    <div className="row-actions">
                      <IconButton label={`Edit ${s.name}`} icon={Pencil} onClick={() => openEdit(s)} />
                      <IconButton label={`Delete ${s.name}`} icon={Trash2} className="danger" onClick={() => setDeleting(s)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <Modal title={editing ? 'Edit supplier' : 'New supplier'} onClose={() => setShowForm(false)} width={500}>
          <form onSubmit={submit} className="stack">
            <Field label="Supplier name"><input value={form.name} onChange={set('name')} required autoFocus /></Field>
            <Field label="Contact person"><input value={form.contactPerson} onChange={set('contactPerson')} /></Field>
            <div className="grid-2">
              <Field label="Phone"><input type="tel" value={form.phone} onChange={set('phone')} /></Field>
              <Field label="Email"><input type="email" value={form.email} onChange={set('email')} /></Field>
            </div>
            <Field label="Address"><input value={form.address} onChange={set('address')} /></Field>
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setShowForm(false)} label={editing ? 'Save changes' : 'Add supplier'} />
          </form>
        </Modal>
      )}

      {deleting && (
        <ConfirmModal title="Delete supplier?" message={`This will permanently delete "${deleting.name}".`} confirmLabel="Delete supplier" busy={busy} onConfirm={confirmDelete} onClose={() => setDeleting(null)} />
      )}
    </PageShell>
  );
}
