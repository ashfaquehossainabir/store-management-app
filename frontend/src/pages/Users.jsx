import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, UserCog } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import SearchInput from '../components/SearchInput';
import { Alert, Avatar, Badge, EmptyState, Field, FormActions, IconButton, Loading } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';

const emptyForm = { name: '', email: '', password: '', role: 'cashier', phone: '' };

const ROLES = {
  admin: { label: 'Admin', tone: 'violet' },
  manager: { label: 'Manager', tone: 'info' },
  cashier: { label: 'Cashier', tone: '' },
};

export default function Users() {
  const { user: me } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [deleting, setDeleting] = useState(null);
  const [deactivating, setDeactivating] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/users', { params: { search: debouncedSearch } }).then((res) => setItems(res.data)).finally(() => setLoading(false));
  };
  useEffect(load, [debouncedSearch, me?.name, me?.email]);

  const openNew = () => { setEditing(null); setForm(emptyForm); setError(''); setShowForm(true); };
  const openEdit = (u) => { setEditing(u); setForm({ name: u.name, email: u.email, password: '', role: u.role, phone: u.phone || '' }); setError(''); setShowForm(true); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing) {
        const payload = { name: form.name, role: form.role, phone: form.phone };
        if (form.password) payload.password = form.password;
        await api.put(`/users/${editing._id}`, payload);
      } else {
        await api.post('/users', form);
      }
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally { setBusy(false); }
  };

  const toggleActive = async (u) => {
    if (u.isActive) {
      setDeactivating(u);
      return;
    }
    try {
      await api.put(`/users/${u._id}`, { isActive: true });
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update user');
    }
  };

  const confirmDeactivate = async () => {
    setBusy(true);
    try {
      await api.put(`/users/${deactivating._id}`, { isActive: false });
      setDeactivating(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update user');
      setDeactivating(null);
    } finally { setBusy(false); }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await api.delete(`/users/${deleting._id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete user');
      setDeleting(null);
    } finally { setBusy(false); }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <PageShell
      title="Team & Access"
      subtitle="Manage who can sign in and what they can do."
      actions={<button className="btn btn-primary" onClick={openNew}><Plus size={17} /> New user</button>}
    >
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search name, email or phone…" /></div>

      {error && !showForm && <Alert standalone>{error}</Alert>}

      {loading && items.length === 0 ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={UserCog} title="No users found">Try a different search.</EmptyState>
      ) : (
        <div className={`table-wrap${loading ? ' is-refreshing' : ''}`}>
          <table className="data-table">
            <thead><tr><th>Name</th><th>Role</th><th>Sign-in</th><th className="num">Actions</th></tr></thead>
            <tbody>
              {items.map((u) => (
                <tr key={u._id}>
                  <td className="cell-main">
                    <div className="person">
                      <Avatar name={u.name} />
                      <div>{u.name}<div className="cell-sub">{u.email}{u.isMainAdmin ? ' (main admin)' : ''}</div></div>
                    </div>
                  </td>
                  <td className="cell-status"><Badge tone={ROLES[u.role]?.tone}>{ROLES[u.role]?.label || u.role}</Badge></td>
                  <td data-label="Sign-in">
                    <button type="button" className="switch" role="switch" aria-checked={u.isActive} aria-label={`${u.name} can sign in`} disabled={u.isMainAdmin} onClick={() => toggleActive(u)}>
                      <i />{u.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="cell-actions">
                    <div className="row-actions">
                      <IconButton label={u.isMainAdmin && !me?.isMainAdmin ? 'Only the main admin can edit this account' : `Edit ${u.name}`} icon={Pencil} disabled={u.isMainAdmin && !me?.isMainAdmin} onClick={() => openEdit(u)} />
                      <IconButton label={`Delete ${u.name}`} icon={Trash2} className="danger" disabled={u.isMainAdmin || u._id === me?._id} onClick={() => setDeleting(u)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <Modal title={editing ? 'Edit user' : 'New user'} onClose={() => setShowForm(false)} width={460}>
          <form onSubmit={submit} className="stack">
            <Field label="Full name"><input value={form.name} onChange={set('name')} required autoFocus /></Field>
            <Field label="Email"><input type="email" value={form.email} onChange={set('email')} required disabled={!!editing} /></Field>
            <Field label={editing ? 'New password (optional)' : 'Password'} hint="At least 6 characters.">
              <input type="password" autoComplete="new-password" value={form.password} onChange={set('password')} minLength={6} required={!editing} />
            </Field>
            <div className="grid-2 keep-2">
              <Field label="Role">
                <select value={form.role} onChange={set('role')} disabled={editing?.isMainAdmin}>
                  <option value="cashier">Cashier</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </select>
              </Field>
              <Field label="Phone"><input type="tel" value={form.phone} onChange={set('phone')} /></Field>
            </div>
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setShowForm(false)} label={editing ? 'Save changes' : 'Add user'} />
          </form>
        </Modal>
      )}

      {deleting && (
        <ConfirmModal title="Delete user?" message={`This will permanently remove access for "${deleting.name}".`} confirmLabel="Delete user" busy={busy} onConfirm={confirmDelete} onClose={() => setDeleting(null)} />
      )}

      {deactivating && (
        <ConfirmModal
          title="Deactivate user?"
          message={`"${deactivating.name}" won't be able to sign in until you turn their access back on.`}
          confirmLabel="Deactivate"
          busy={busy}
          onConfirm={confirmDeactivate}
          onClose={() => setDeactivating(null)}
        />
      )}
    </PageShell>
  );
}
