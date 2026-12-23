import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Package, SlidersHorizontal, FileDown, History } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import SearchInput from '../components/SearchInput';
import { Alert, Badge, EmptyState, Field, FormActions, IconButton, Loading, Pagination } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatMoney } from '../utils/currency';
import { exportToCSV } from '../utils/csv';

const emptyForm = { name: '', sku: '', barcode: '', category: '', unit: 'pcs', costPrice: '', sellPrice: '', stock: '', reorderLevel: 5, description: '' };

export default function Products() {
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'manager';
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [symbol, setSymbol] = useState('$');

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [adjusting, setAdjusting] = useState(null);
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustError, setAdjustError] = useState('');

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data));
    api.get('/settings').then((res) => setSymbol(res.data.currencySymbol || '$'));
  }, []);

  const load = () => {
    setLoading(true);
    api
      .get('/products', { params: { search: debouncedSearch, category: categoryFilter, lowStock: lowStockOnly || undefined, page, limit: 12 } })
      .then((res) => {
        setItems(res.data.items);
        setPages(res.data.pages || 1);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, [debouncedSearch, categoryFilter, lowStockOnly, page]);
  useEffect(() => setPage(1), [debouncedSearch, categoryFilter, lowStockOnly]);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setShowForm(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name, sku: p.sku, barcode: p.barcode || '', category: p.category?._id || '',
      unit: p.unit, costPrice: p.costPrice, sellPrice: p.sellPrice, stock: p.stock, reorderLevel: p.reorderLevel, description: p.description || '',
    });
    setError('');
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = {
        ...form,
        category: form.category || null,
        costPrice: Number(form.costPrice) || 0,
        sellPrice: Number(form.sellPrice) || 0,
        stock: Number(form.stock) || 0,
        reorderLevel: Number(form.reorderLevel) || 0,
      };
      if (editing) {
        await api.put(`/products/${editing._id}`, payload);
      } else {
        await api.post('/products', payload);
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
      await api.delete(`/products/${deleting._id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete product');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const stockBadge = (p) => {
    if (p.stock <= 0) return { label: 'Out of stock', tone: 'bad' };
    if (p.stock <= p.reorderLevel) return { label: 'Low stock', tone: 'warn' };
    return { label: 'In stock', tone: 'good' };
  };

  const openAdjust = (p) => {
    setAdjusting(p);
    setAdjustQty('');
    setAdjustReason('');
    setAdjustError('');
  };

  const submitAdjust = async (e) => {
    e.preventDefault();
    const qty = Number(adjustQty);
    if (!qty) {
      setAdjustError('Enter a non-zero quantity');
      return;
    }
    setBusy(true);
    setAdjustError('');
    try {
      await api.patch(`/products/${adjusting._id}/stock`, { adjustment: qty, reason: adjustReason });
      setAdjusting(null);
      load();
    } catch (err) {
      setAdjustError(err.response?.data?.message || 'Could not adjust stock');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    const res = await api.get('/products', { params: { search: debouncedSearch, category: categoryFilter, lowStock: lowStockOnly || undefined, export: 'true' } });
    exportToCSV(
      'products.csv',
      res.data.items.map((p) => ({
        Name: p.name,
        SKU: p.sku,
        Barcode: p.barcode || '',
        Category: p.category?.name || '',
        Unit: p.unit,
        'Cost Price': p.costPrice,
        'Sell Price': p.sellPrice,
        Stock: p.stock,
        'Reorder Level': p.reorderLevel,
      }))
    );
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <PageShell
      title="Products"
      subtitle="Manage your product catalog and stock levels."
      actions={
        <>
          {canManage && <Link to="/products/stock-history" className="btn"><History size={17} /> Stock history</Link>}
          <button className="btn" onClick={exportCsv}><FileDown size={17} /> Export CSV</button>
          {canManage && <button className="btn btn-primary" onClick={openNew}><Plus size={17} /> New product</button>}
        </>
      }
    >
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, SKU or barcode…" />
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={lowStockOnly} onChange={(e) => setLowStockOnly(e.target.checked)} />
          Low stock only
        </label>
      </div>

      {error && !showForm && <Alert standalone>{error}</Alert>}

      {loading && items.length === 0 ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={Package} title="No products found">Try a different search or clear the filters.</EmptyState>
      ) : (
        <>
          <div className={`table-wrap${loading ? ' is-refreshing' : ''}`}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th className="num">Price</th>
                  <th className="num">In stock</th>
                  <th>Status</th>
                  {canManage && <th className="num">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((p) => {
                  const badge = stockBadge(p);
                  return (
                    <tr key={p._id}>
                      <td className="cell-main">{p.name}<div className="cell-sub">{p.sku}</div></td>
                      <td className="muted" data-label="Category">{p.category?.name || 'Uncategorized'}</td>
                      <td className="num strong" data-label="Price">{formatMoney(p.sellPrice, symbol)}</td>
                      <td className="num nowrap" data-label="In stock"><span><b>{p.stock}</b> <span className="subtle">{p.unit}</span></span></td>
                      <td className="cell-status"><Badge tone={badge.tone}>{badge.label}</Badge></td>
                      {canManage && (
                        <td className="cell-actions">
                          <div className="row-actions">
                            <IconButton label={`Adjust stock of ${p.name}`} icon={SlidersHorizontal} onClick={() => openAdjust(p)} />
                            <IconButton label={`Edit ${p.name}`} icon={Pencil} onClick={() => openEdit(p)} />
                            <IconButton label={`Delete ${p.name}`} icon={Trash2} className="danger" onClick={() => setDeleting(p)} />
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}

      {showForm && (
        <Modal title={editing ? 'Edit product' : 'New product'} onClose={() => setShowForm(false)} width={620}>
          <form onSubmit={submit} className="stack">
            <Field label="Product name"><input value={form.name} onChange={set('name')} required autoFocus /></Field>
            <div className="grid-2 keep-2">
              <Field label="SKU"><input value={form.sku} onChange={set('sku')} required /></Field>
              <Field label="Barcode"><input value={form.barcode} onChange={set('barcode')} /></Field>
            </div>
            <div className="grid-2 keep-2">
              <Field label="Category">
                <select value={form.category} onChange={set('category')}>
                  <option value="">Uncategorized</option>
                  {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Unit"><input value={form.unit} onChange={set('unit')} placeholder="pcs, kg, box…" /></Field>
            </div>
            <div className="grid-2 keep-2">
              <Field label={`Cost price (${symbol})`}><input type="number" inputMode="decimal" step="0.01" min="0" value={form.costPrice} onChange={set('costPrice')} required /></Field>
              <Field label={`Sell price (${symbol})`}><input type="number" inputMode="decimal" step="0.01" min="0" value={form.sellPrice} onChange={set('sellPrice')} required /></Field>
            </div>
            <div className="grid-2 keep-2">
              <Field label="Stock quantity"><input type="number" inputMode="numeric" min="0" value={form.stock} onChange={set('stock')} required /></Field>
              <Field label="Reorder level"><input type="number" inputMode="numeric" min="0" value={form.reorderLevel} onChange={set('reorderLevel')} /></Field>
            </div>
            <Field label="Description"><textarea rows={2} value={form.description} onChange={set('description')} /></Field>
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setShowForm(false)} label={editing ? 'Save changes' : 'Add product'} />
          </form>
        </Modal>
      )}

      {adjusting && (
        <Modal title="Adjust stock" onClose={() => setAdjusting(null)} width={420}>
          <form onSubmit={submitAdjust} className="stack">
            <div className="summary-line"><span className="strong">{adjusting.name}</span><span><b>{adjusting.stock}</b> {adjusting.unit} now</span></div>
            <Field label="Quantity change" hint="Use a positive number to add stock, or a negative one to remove it.">
              <input type="number" value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} placeholder="10 or -5" required autoFocus />
            </Field>
            <Field label="Reason"><input value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="Damaged, recount…" /></Field>
            <Alert>{adjustError}</Alert>
            <FormActions busy={busy} onCancel={() => setAdjusting(null)} label="Save adjustment" />
          </form>
        </Modal>
      )}

      {deleting && (
        <ConfirmModal
          title="Delete product?"
          message={`This will permanently delete "${deleting.name}".`}
          confirmLabel="Delete product"
          busy={busy}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </PageShell>
  );
}
