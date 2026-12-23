import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Tags } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import SearchInput from '../components/SearchInput';
import { Alert, EmptyState, Field, FormActions, IconButton, Loading } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { toneOf } from '../utils/tone';

const COLORS = [['good', 'Green'], ['info', 'Teal'], ['warn', 'Amber'], ['violet', 'Violet'], ['bad', 'Red']];

export default function Categories() {
  const { user } = useAuth();
  const { money } = useSettings();
  const canManage = user?.role === 'admin' || user?.role === 'manager';
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', description: '', color: 'good' });

  const load = () => {
    setLoading(true);
    api.get('/categories').then((res) => setCategories(res.data)).finally(() => setLoading(false));
  };

  useEffect(load, []);

  const filtered = categories.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', description: '', color: 'good' });
    setError('');
    setShowForm(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({ name: c.name, description: c.description || '', color: toneOf(c) });
    setError('');
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing) {
        await api.put(`/categories/${editing._id}`, form);
      } else {
        await api.post('/categories', form);
      }
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await api.delete(`/categories/${deleting._id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete category');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell
      title="Categories"
      subtitle="Organize your products so they're quick to find at the till."
      actions={canManage && <button className="btn btn-primary" onClick={openNew}><Plus size={17} /> New category</button>}
    >
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search categories…" /></div>

      {error && !showForm && <Alert standalone>{error}</Alert>}

      {loading && categories.length === 0 ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Tags} title="No categories found">{search ? 'Try a different search.' : 'Add one to start grouping products.'}</EmptyState>
      ) : (
        <ul className={`tile-grid${loading ? ' is-refreshing' : ''}`}>
          {filtered.map((c) => (
            <li className="card tile" key={c._id}>
              <span className={`thumb ${toneOf(c)}`} aria-hidden="true"><Tags size={19} /></span>
              <div className="tile-body">
                <h2><Link to={`/products?category=${c._id}`} className="name-link">{c.name}</Link></h2>
                <p className="muted">{c.description || 'No description'}</p>
                <p className="tile-meta"><b>{c.products}</b> product{c.products === 1 ? '' : 's'}, <b className="mono">{money(c.value)}</b> in stock</p>
              </div>
              {canManage && (
                <div className="row-actions">
                  <IconButton label={`Edit ${c.name}`} icon={Pencil} onClick={() => openEdit(c)} />
                  <IconButton label={`Delete ${c.name}`} icon={Trash2} className="danger" onClick={() => setDeleting(c)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {showForm && (
        <Modal title={editing ? 'Edit category' : 'New category'} onClose={() => setShowForm(false)} width={440}>
          <form onSubmit={submit} className="stack">
            <Field label="Name"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus /></Field>
            <Field label="Description"><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <fieldset className="swatches">
              <legend className="field-label">Colour at the till</legend>
              {COLORS.map(([value, label]) => (
                <label key={value} title={label}><input type="radio" name="color" aria-label={label} checked={form.color === value} onChange={() => setForm({ ...form, color: value })} /><i className={`swatch ${value}`} /></label>
              ))}
            </fieldset>
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setShowForm(false)} label={editing ? 'Save changes' : 'Add category'} />
          </form>
        </Modal>
      )}

      {deleting && (
        <ConfirmModal
          title="Delete category?"
          message={`This will permanently delete "${deleting.name}".`}
          confirmLabel="Delete category"
          busy={busy}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </PageShell>
  );
}
