import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Barcode, Ellipsis, FileDown, FileUp, History, LayoutGrid, List, Package, Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import ImportModal from '../components/ImportModal';
import LabelsModal from '../components/LabelsModal';
import Menu from '../components/Menu';
import ProductForm from '../components/ProductForm';
import SearchInput from '../components/SearchInput';
import Thumb from '../components/Thumb';
import { toast } from '../components/Toaster';
import { Alert, Badge, EmptyState, Field, FormActions, IconButton, Loading, Pagination } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { useSettings } from '../hooks/useSettings';
import { exportToCSV } from '../utils/csv';
import { formatDate } from '../utils/date';

const DAY = 86400000;
const VIEW_KEY = 'sf-products-view';
const STATUSES = [['', 'All'], ['low', 'Low'], ['out', 'Out of stock'], ['expiring', 'Expiring']];
const SORTS = [['newest', 'Newest first'], ['name', 'Name, A to Z'], ['stock-low', 'Lowest stock'], ['price-high', 'Highest price'], ['price-low', 'Lowest price']];

function stockBadge(p) {
  if (p.stock <= 0) return ['Out of stock', 'bad'];
  if (p.stock <= p.reorderLevel) return ['Low stock', 'warn'];
  return ['In stock', 'good'];
}

function Expiry({ date, alertDays }) {
  if (!date) return null;
  const left = new Date(date) - Date.now();
  const tone = left < 0 ? 'text-bad' : left < alertDays * DAY ? 'text-warn' : 'subtle';
  return <div className={`small ${tone}`}>{left < 0 ? 'Expired' : 'Expires'} {formatDate(date)}</div>;
}

export default function Products() {
  const { user } = useAuth();
  const { money, settings } = useSettings();
  const canManage = user?.role === 'admin' || user?.role === 'manager';
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const debouncedSearch = useDebounce(search);
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [sort, setSort] = useState('newest');
  const [view, setView] = useState(() => localStorage.getItem(VIEW_KEY) || 'list');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const [editing, setEditing] = useState(null); // null, 'new' or a product
  const [labels, setLabels] = useState(null);
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [adjusting, setAdjusting] = useState(null);
  const [adjust, setAdjust] = useState({ qty: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadCategories = () => api.get('/categories').then((res) => setCategories(res.data)).catch(() => {});
  useEffect(() => { loadCategories(); }, []);

  // Links from alerts, search and "Add new" land here with their filter in the address.
  useEffect(() => {
    if (![...searchParams.keys()].length) return;
    setSearch(searchParams.get('search') || '');
    setCategory(searchParams.get('category') || '');
    setStatus(searchParams.get('status') || '');
    if (searchParams.get('new') === '1' && canManage) setEditing('new');
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, canManage]);

  const filters = { search: debouncedSearch, category, status: status || undefined, sort };
  const load = () => {
    setLoading(true);
    api
      .get('/products', { params: { ...filters, page, limit: 12 } })
      .then((res) => {
        setItems(res.data.items);
        setTotal(res.data.total);
        setPages(res.data.pages || 1);
        setError('');
      })
      .catch(() => setError('Could not load products'))
      .finally(() => setLoading(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [debouncedSearch, category, status, sort, page]);
  useEffect(() => setPage(1), [debouncedSearch, category, status, sort]);

  const changeView = (next) => { setView(next); localStorage.setItem(VIEW_KEY, next); };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await api.delete(`/products/${deleting._id}`);
      toast('Product deleted');
      load();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete product', 'bad');
    } finally { setBusy(false); setDeleting(null); }
  };

  const openAdjust = (p) => { setAdjusting(p); setAdjust({ qty: '', reason: '' }); setError(''); };
  const submitAdjust = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.patch(`/products/${adjusting._id}/stock`, { adjustment: Number(adjust.qty), reason: adjust.reason });
      setAdjusting(null);
      toast('Stock updated');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not adjust stock');
    } finally { setBusy(false); }
  };

  const fetchAll = () => api.get('/products', { params: { ...filters, export: 'true' } }).then((res) => res.data.items);
  const exportCsv = async () => {
    exportToCSV('products.csv', (await fetchAll()).map((p) => ({
      Name: p.name, SKU: p.sku, Barcode: p.barcode || '', Category: p.category?.name || '', Unit: p.unit,
      'Cost Price': p.costPrice, 'Sell Price': p.sellPrice, Stock: p.stock, 'Reorder Level': p.reorderLevel, Description: p.description || '',
    })));
  };

  const actionsFor = (p) => canManage && (
    <div className="row-actions">
      <IconButton label={`Adjust stock of ${p.name}`} icon={SlidersHorizontal} onClick={() => openAdjust(p)} />
      <IconButton label={`Edit ${p.name}`} icon={Pencil} onClick={() => setEditing(p)} />
      <IconButton label={`Print labels for ${p.name}`} icon={Barcode} onClick={() => setLabels([p])} />
      <IconButton label={`Delete ${p.name}`} icon={Trash2} className="danger" onClick={() => setDeleting(p)} />
    </div>
  );
  const alertDays = settings.expiryAlertDays ?? 30;
  const filtered = search || category || status;

  return (
    <PageShell
      title="Products"
      subtitle={`${total} ${filtered ? 'matching' : 'in your catalog'}`}
      actions={
        <>
          <Menu
            className="btn"
            button={<><Ellipsis size={17} /> More</>}
            items={[
              canManage && { label: 'Import from CSV', icon: FileUp, onClick: () => setImporting(true) },
              { label: 'Export to CSV', icon: FileDown, onClick: exportCsv },
              canManage && items.length > 0 && { label: 'Print barcode labels', icon: Barcode, onClick: async () => setLabels(await fetchAll()) },
              canManage && { label: 'Stock history', icon: History, to: '/products/stock-history' },
            ]}
          />
          {canManage && <button className="btn btn-primary" onClick={() => setEditing('new')}><Plus size={17} /> New product</button>}
        </>
      }
    >
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, SKU or barcode…" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
          {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <div className="segmented" role="group" aria-label="Stock status">
          {STATUSES.map(([value, label]) => <button key={label} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}>{label}</button>)}
        </div>
        <div className="segmented view-switch push" role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'list'} aria-label="List" title="List" onClick={() => changeView('list')}><List size={18} /></button>
          <button type="button" aria-pressed={view === 'grid'} aria-label="Grid" title="Grid" onClick={() => changeView('grid')}><LayoutGrid size={18} /></button>
        </div>
      </div>

      {error && !adjusting && <Alert standalone>{error}</Alert>}

      {loading && items.length === 0 ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={Package} title={filtered ? 'No products match' : 'No products yet'}>{filtered ? 'Try a different search or clear the filters.' : 'Add your first product, or import a list from CSV.'}</EmptyState>
      ) : (
        <>
          {view === 'grid' ? (
            <ul className={`catalog${loading ? ' is-refreshing' : ''}`}>
              {items.map((p) => {
                const [label, tone] = stockBadge(p);
                return (
                  <li key={p._id} className="card catalog-item">
                    <Thumb product={p} className="cover" />
                    <div className="catalog-body">
                      <h2>{p.name}</h2>
                      <span className="cell-sub">{p.category?.name || 'Uncategorized'}</span>
                      <div className="catalog-price"><strong className="mono">{money(p.sellPrice)}</strong><Badge tone={tone}>{tone === 'good' ? `${p.stock} ${p.unit}` : tone === 'warn' ? `${p.stock} left` : label}</Badge></div>
                      <Expiry date={p.expiryDate} alertDays={alertDays} />
                    </div>
                    {actionsFor(p)}
                  </li>
                );
              })}
            </ul>
          ) : (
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
                    const [label, tone] = stockBadge(p);
                    return (
                      <tr key={p._id}>
                        <td className="cell-main"><div className="person"><Thumb product={p} /><div>{p.name}<div className="cell-sub">{p.sku}</div></div></div></td>
                        <td className="muted" data-label="Category">{p.category?.name || 'Uncategorized'}</td>
                        <td className="num strong" data-label="Price">{money(p.sellPrice)}</td>
                        <td className="num nowrap" data-label="In stock"><span><b>{p.stock}</b> <span className="subtle">{p.unit}</span></span></td>
                        <td className="cell-status"><div><Badge tone={tone}>{label}</Badge><Expiry date={p.expiryDate} alertDays={alertDays} /></div></td>
                        {canManage && <td className="cell-actions">{actionsFor(p)}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}

      {editing && (
        <ProductForm
          product={editing === 'new' ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={(message) => { setEditing(null); toast(message); load(); }}
        />
      )}
      {labels && <LabelsModal products={labels} onClose={() => setLabels(null)} />}
      {importing && <ImportModal onClose={() => setImporting(false)} onImported={() => { load(); loadCategories(); }} />}

      {adjusting && (
        <Modal title="Adjust stock" onClose={() => setAdjusting(null)} width={420}>
          <form onSubmit={submitAdjust} className="stack">
            <div className="summary-line"><span className="strong">{adjusting.name}</span><span className="nowrap"><b>{adjusting.stock}</b> {adjusting.unit} now</span></div>
            <Field label="Quantity change" hint={Number(adjust.qty) ? `New stock will be ${adjusting.stock + Number(adjust.qty)} ${adjusting.unit}.` : 'Use a positive number to add stock, or a negative one to remove it.'}>
              <input type="number" step="any" value={adjust.qty} onChange={(e) => setAdjust({ ...adjust, qty: e.target.value })} placeholder="10 or -5" required autoFocus />
            </Field>
            <Field label="Reason"><input value={adjust.reason} onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })} placeholder="Damaged, recount…" /></Field>
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setAdjusting(null)} label="Save adjustment" />
          </form>
        </Modal>
      )}

      {deleting && (
        <ConfirmModal title="Delete product?" message={`This will permanently delete "${deleting.name}".`} confirmLabel="Delete product" busy={busy} onConfirm={confirmDelete} onClose={() => setDeleting(null)} />
      )}
    </PageShell>
  );
}
