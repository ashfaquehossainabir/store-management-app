import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, PackageCheck, X, ClipboardList, Ban, Pencil, Trash2, Eye, Download, FileDown } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import SearchInput from '../components/SearchInput';
import { Alert, Badge, EmptyState, Field, FormActions, IconButton, Loading } from '../components/ui';
import api from '../api/axios';
import { useDebounce } from '../hooks/useDebounce';
import { formatMoney } from '../utils/currency';
import { downloadBlob } from '../utils/download';
import { exportToCSV } from '../utils/csv';

const STATUS = {
  pending: { label: 'Pending', tone: 'warn' },
  received: { label: 'Received', tone: 'good' },
  cancelled: { label: 'Cancelled', tone: 'bad' },
};

export default function Purchases() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [symbol, setSymbol] = useState('$');
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [supplier, setSupplier] = useState('');
  const [lines, setLines] = useState([]);
  const [shipping, setShipping] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [receiving, setReceiving] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [viewing, setViewing] = useState(null);

  const load = () => {
    setLoading(true);
    api
      .get('/purchases', { params: { search: debouncedSearch } })
      .then((res) => setItems(res.data.items))
      .finally(() => setLoading(false));
  };

  useEffect(load, [debouncedSearch]);

  useEffect(() => {
    api.get('/suppliers').then((res) => setSuppliers(res.data));
    api.get('/products', { params: { export: 'true', sort: 'name' } }).then((res) => setProducts(res.data.items));
    api.get('/settings').then((res) => setSymbol(res.data.currencySymbol || '$'));
  }, []);

  useEffect(() => {
    if (searchParams.get('reorder') !== '1') return;
    api.get('/dashboard/low-stock').then((res) => {
      const low = res.data || [];
      setEditing(null);
      setSupplier('');
      setLines(
        low.length > 0
          ? low.map((p) => ({ product: p._id, quantity: Math.max(1, p.reorderLevel * 2 - p.stock), cost: p.costPrice }))
          : [{ product: '', quantity: 1, cost: 0 }]
      );
      setShipping(0);
      setError('');
      setShowForm(true);
    });
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const openNew = () => {
    setEditing(null);
    setSupplier('');
    setLines([{ product: '', quantity: 1, cost: 0 }]);
    setShipping(0);
    setError('');
    setShowForm(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setSupplier(p.supplier);
    setLines(p.items.map((it) => ({ product: it.product || '', quantity: it.quantity, cost: it.cost })));
    setShipping(p.shipping || 0);
    setError('');
    setShowForm(true);
  };

  const addLine = () => setLines((l) => [...l, { product: '', quantity: 1, cost: 0 }]);
  const removeLine = (i) => setLines((l) => l.filter((_, idx) => idx !== i));
  const updateLine = (i, field, value) => {
    setLines((l) =>
      l.map((line, idx) => {
        if (idx !== i) return line;
        const next = { ...line, [field]: value };
        if (field === 'product') {
          const p = products.find((pr) => pr._id === value);
          if (p) next.cost = p.costPrice;
        }
        return next;
      })
    );
  };

  const total = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.cost) || 0), 0) + Number(shipping || 0);

  const exportCsv = async () => {
    const res = await api.get('/purchases', { params: { search: debouncedSearch, export: 'true' } });
    exportToCSV(
      'purchase-orders.csv',
      res.data.items.map((p) => ({
        'PO Number': p.poNumber,
        Supplier: p.supplierName,
        Status: p.status,
        Date: new Date(p.createdAt).toLocaleDateString(),
        Subtotal: p.subtotal,
        Shipping: p.shipping,
        Total: p.total,
      }))
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const validLines = lines.filter((l) => l.product && Number(l.quantity) > 0);
      if (validLines.length === 0) throw new Error('Add at least one product line');
      const payload = {
        supplier,
        shipping: Number(shipping) || 0,
        items: validLines.map((l) => {
          const p = products.find((pr) => pr._id === l.product);
          return { product: l.product, name: p?.name, sku: p?.sku, quantity: Number(l.quantity), cost: Number(l.cost) };
        }),
      };
      if (editing) {
        await api.put(`/purchases/${editing._id}`, payload);
      } else {
        await api.post('/purchases', payload);
      }
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Something went wrong');
    } finally { setBusy(false); }
  };

  const confirmReceive = async () => {
    setBusy(true);
    try {
      await api.patch(`/purchases/${receiving._id}/receive`);
      setReceiving(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not receive order');
      setReceiving(null);
    } finally { setBusy(false); }
  };

  const confirmCancel = async () => {
    setBusy(true);
    try {
      await api.patch(`/purchases/${cancelling._id}/cancel`);
      setCancelling(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel order');
      setCancelling(null);
    } finally { setBusy(false); }
  };

  const downloadPdf = (p) => downloadBlob(api.get(`/purchases/${p._id}/pdf`, { responseType: 'blob' }), `${p.poNumber}.pdf`);

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await api.delete(`/purchases/${deleting._id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete purchase order');
      setDeleting(null);
    } finally { setBusy(false); }
  };

  const formatDate = (d) => new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const closeViewAnd = (next) => () => {
    const order = viewing;
    setViewing(null);
    next(order);
  };

  return (
    <PageShell
      title="Purchase Orders"
      subtitle="Restock from your suppliers and receive inventory."
      actions={
        <>
          <button className="btn" onClick={exportCsv}><FileDown size={17} /> Export CSV</button>
          <button className="btn btn-primary" onClick={openNew}><Plus size={17} /> New order</button>
        </>
      }
    >
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search PO number or supplier…" /></div>

      {error && !showForm && !deleting && <Alert standalone>{error}</Alert>}

      {loading && items.length === 0 ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No purchase orders found">{search ? 'Try a different search.' : 'Create an order to restock from a supplier.'}</EmptyState>
      ) : (
        <div className={`table-wrap${loading ? ' is-refreshing' : ''}`}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Supplier</th>
                <th className="num">Items</th>
                <th className="num">Total</th>
                <th>Status</th>
                <th className="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p._id} data-clickable onClick={() => setViewing(p)}>
                  <td className="cell-main">{p.poNumber}<div className="cell-sub nowrap">{new Date(p.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</div></td>
                  <td data-label="Supplier">{p.supplierName}</td>
                  <td className="num" data-label="Items">{p.items.length}</td>
                  <td className="num strong" data-label="Total">{formatMoney(p.total, symbol)}</td>
                  <td className="cell-status"><Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge></td>
                  <td className="cell-actions" onClick={(e) => e.stopPropagation()}>
                    <div className="row-actions">
                      {p.status === 'pending' && (
                        <>
                          <IconButton label={`Receive ${p.poNumber}`} icon={PackageCheck} className="good" onClick={() => setReceiving(p)} />
                          <IconButton label={`Edit ${p.poNumber}`} icon={Pencil} onClick={() => openEdit(p)} />
                        </>
                      )}
                      <IconButton label={`View ${p.poNumber}`} icon={Eye} onClick={() => setViewing(p)} />
                      <IconButton label={`Download PDF of ${p.poNumber}`} icon={Download} onClick={() => downloadPdf(p)} />
                      {p.status === 'pending' && <IconButton label={`Cancel ${p.poNumber}`} icon={Ban} className="danger" onClick={() => setCancelling(p)} />}
                      <IconButton label={`Delete ${p.poNumber}`} icon={Trash2} className="danger" onClick={() => setDeleting(p)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <Modal title={editing ? `Edit ${editing.poNumber}` : 'New purchase order'} onClose={() => setShowForm(false)} width={680}>
          <form onSubmit={submit} className="stack">
            <Field label="Supplier">
              <select value={supplier} onChange={(e) => setSupplier(e.target.value)} required>
                <option value="">Select a supplier</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </Field>

            <div className="po-lines">
              <div className="po-line po-line-head" aria-hidden="true"><span>Product</span><span>Qty</span><span>Unit cost ({symbol})</span><span /></div>
              {lines.map((line, i) => (
                <div key={i} className="po-line">
                  <select value={line.product} onChange={(e) => updateLine(i, 'product', e.target.value)} required aria-label={`Product, line ${i + 1}`}>
                    <option value="">Select product</option>
                    {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                  </select>
                  <label className="po-cell"><span>Qty</span><input type="number" inputMode="numeric" min="1" value={line.quantity} onChange={(e) => updateLine(i, 'quantity', e.target.value)} placeholder="Qty" aria-label={`Quantity, line ${i + 1}`} /></label>
                  <label className="po-cell"><span>Cost</span><input type="number" inputMode="decimal" min="0" step="0.01" value={line.cost} onChange={(e) => updateLine(i, 'cost', e.target.value)} placeholder="Cost" aria-label={`Unit cost, line ${i + 1}`} /></label>
                  <IconButton label={`Remove line ${i + 1}`} icon={X} className="danger" onClick={() => removeLine(i)} />
                </div>
              ))}
              <button type="button" className="btn btn-sm" onClick={addLine}><Plus size={16} /> Add line</button>
            </div>

            <div className="po-totals">
              <Field label={`Shipping and handling (${symbol})`}><input type="number" inputMode="decimal" min="0" step="0.01" value={shipping} onChange={(e) => setShipping(e.target.value)} /></Field>
              <div className="balance"><span>Order total</span><strong>{formatMoney(total, symbol)}</strong></div>
            </div>

            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setShowForm(false)} label={editing ? 'Save changes' : 'Create order'} />
          </form>
        </Modal>
      )}

      {receiving && (
        <ConfirmModal
          title="Receive this order?"
          message={`Marking "${receiving.poNumber}" as received will add its items to your inventory.`}
          confirmLabel="Receive stock"
          danger={false}
          busy={busy}
          onConfirm={confirmReceive}
          onClose={() => setReceiving(null)}
        />
      )}
      {cancelling && (
        <ConfirmModal
          title="Cancel this order?"
          message={`This will cancel "${cancelling.poNumber}". No stock will be added.`}
          confirmLabel="Cancel order"
          cancelLabel="Keep order"
          busy={busy}
          onConfirm={confirmCancel}
          onClose={() => setCancelling(null)}
        />
      )}
      {deleting && (
        <ConfirmModal
          title="Delete this purchase order?"
          message={
            deleting.status === 'received'
              ? `"${deleting.poNumber}" was already received, so deleting it will also remove the stock it added to your inventory. This cannot be undone.`
              : `This will permanently delete "${deleting.poNumber}". This cannot be undone.`
          }
          confirmLabel="Delete order"
          busy={busy}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}

      {viewing && (
        <Modal title={viewing.poNumber} onClose={() => setViewing(null)} width={700}>
          <div className="stack">
            <dl className="po-meta">
              <div><dt>Supplier</dt><dd>{viewing.supplierName}</dd></div>
              <div><dt>Created</dt><dd>{formatDate(viewing.createdAt)}</dd></div>
              {viewing.receivedAt && <div><dt>Received</dt><dd>{formatDate(viewing.receivedAt)}</dd></div>}
              <div><dt>Status</dt><dd><Badge tone={STATUS[viewing.status].tone}>{STATUS[viewing.status].label}</Badge></dd></div>
            </dl>

            <div className="table-wrap">
              <table className="mini-table">
                <thead><tr><th>Item</th><th className="num">Cost</th><th className="num">Qty</th><th className="num">Total</th></tr></thead>
                <tbody>
                  {viewing.items.map((it, i) => (
                    <tr key={i}>
                      <td><span className="strong">{it.name}</span><div className="cell-sub">{it.sku}</div></td>
                      <td className="num">{formatMoney(it.cost, symbol)}</td>
                      <td className="num">{it.quantity}</td>
                      <td className="num strong">{formatMoney(it.total, symbol)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="totals">
              <div><dt>Subtotal</dt><dd>{formatMoney(viewing.subtotal, symbol)}</dd></div>
              {viewing.shipping > 0 && <div><dt>Shipping</dt><dd>{formatMoney(viewing.shipping, symbol)}</dd></div>}
              <div className="totals-main"><dt>Total</dt><dd>{formatMoney(viewing.total, symbol)}</dd></div>
            </dl>

            {viewing.notes && <p className="muted"><strong>Notes: </strong>{viewing.notes}</p>}

            <div className="modal-actions po-view-actions">
              <button className="btn btn-danger-quiet" onClick={closeViewAnd(setDeleting)}><Trash2 size={17} /> Delete</button>
              {viewing.status === 'pending' && <button className="btn btn-danger-quiet" onClick={closeViewAnd(setCancelling)}><Ban size={17} /> Cancel order</button>}
              <button className={`btn${viewing.status === 'pending' ? '' : ' btn-primary'}`} onClick={() => downloadPdf(viewing)}><Download size={17} /> PDF</button>
              {viewing.status === 'pending' && (
                <>
                  <button className="btn" onClick={closeViewAnd(openEdit)}><Pencil size={17} /> Edit</button>
                  <button className="btn btn-primary" onClick={closeViewAnd(setReceiving)}><PackageCheck size={17} /> Receive</button>
                </>
              )}
            </div>
          </div>
        </Modal>
      )}
    </PageShell>
  );
}
