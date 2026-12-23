import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import Modal from './Modal';
import Thumb from './Thumb';
import { Alert, Field, FormActions } from './ui';
import api from '../api/axios';
import { useSettings } from '../hooks/useSettings';
import { toInputDate } from '../utils/date';
import { fileToThumbnail } from '../utils/image';

const TEXT = { name: '', sku: '', barcode: '', category: '', unit: 'pcs', costPrice: '', sellPrice: '', stock: '', reorderLevel: 5, description: '', expiryDate: '', image: '' };

function suggestSku(name) {
  const letters = name.replace(/[^a-z0-9 ]/gi, '').split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w.slice(0, 3)).join('').toUpperCase() || 'ITEM';
  return `${letters}-${Math.floor(1000 + Math.random() * 9000)}`;
}

export default function ProductForm({ product, categories, onClose, onSaved }) {
  const { symbol, settings } = useSettings();
  const fileInput = useRef(null);
  const [form, setForm] = useState(() =>
    product
      ? { ...Object.fromEntries(Object.keys(TEXT).map((k) => [k, product[k] ?? ''])), category: product.category?._id || '', expiryDate: product.expiryDate ? toInputDate(product.expiryDate) : '' }
      : { ...TEXT, reorderLevel: settings.lowStockThreshold ?? 5 }
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const sell = Number(form.sellPrice) || 0;
  const cost = Number(form.costPrice) || 0;
  const margin = sell > 0 ? Math.round(((sell - cost) / sell) * 100) : null;

  const pickImage = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const image = await fileToThumbnail(file);
      setForm((f) => ({ ...f, image }));
      setError('');
    } catch {
      setError('That file could not be read as an image. Try a JPG or PNG.');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const payload = {
      ...form,
      sku: form.sku.trim() || suggestSku(form.name),
      category: form.category || null,
      costPrice: cost,
      sellPrice: sell,
      stock: Number(form.stock) || 0,
      reorderLevel: Number(form.reorderLevel) || 0,
      // The end of that day, so an item is still good on its expiry date.
      expiryDate: form.expiryDate ? new Date(`${form.expiryDate}T23:59:59`) : null,
    };
    try {
      if (product) await api.put(`/products/${product._id}`, payload);
      else await api.post('/products', payload);
      onSaved(product ? 'Product updated' : 'Product added');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save the product');
      setBusy(false);
    }
  };

  return (
    <Modal title={product ? 'Edit product' : 'New product'} onClose={onClose} width={640}>
      <form onSubmit={submit} className="stack">
        <div className="photo-field">
          <Thumb className="xl" product={{ name: form.name || '+', image: form.image, category: categories.find((c) => c._id === form.category) }} />
          <div className="photo-name">
            <Field label="Product name"><input value={form.name} onChange={set('name')} required autoFocus /></Field>
            <div className="photo-actions">
              <button type="button" className="btn btn-sm" onClick={() => fileInput.current.click()}><ImagePlus size={16} /> {form.image ? 'Change photo' : 'Add photo'}</button>
              {form.image && <button type="button" className="btn btn-sm btn-danger-quiet" onClick={() => setForm({ ...form, image: '' })}><X size={16} /> Remove</button>}
              <input ref={fileInput} type="file" accept="image/*" hidden onChange={pickImage} />
            </div>
          </div>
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
          <Field label="SKU" hint={product ? '' : 'Leave empty to create one.'}><input value={form.sku} onChange={set('sku')} required={!!product} /></Field>
          <Field label="Barcode"><input value={form.barcode} onChange={set('barcode')} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} placeholder="Scan or type" /></Field>
        </div>
        <div className="grid-2 keep-2">
          <Field label={`Cost price (${symbol})`}><input type="number" inputMode="decimal" min="0" step="0.01" value={form.costPrice} onChange={set('costPrice')} required /></Field>
          <Field label={`Sell price (${symbol})`} hint={margin === null ? '' : margin < 0 ? 'Sells below cost' : `${margin}% margin`}><input type="number" inputMode="decimal" min="0" step="0.01" value={form.sellPrice} onChange={set('sellPrice')} required /></Field>
        </div>
        <div className="grid-3">
          <Field label="In stock"><input type="number" inputMode="decimal" min="0" step="any" value={form.stock} onChange={set('stock')} required /></Field>
          <Field label="Reorder at"><input type="number" inputMode="decimal" min="0" step="any" value={form.reorderLevel} onChange={set('reorderLevel')} /></Field>
          <Field label="Expiry date"><input type="date" value={form.expiryDate} onChange={set('expiryDate')} /></Field>
        </div>
        <Field label="Description"><textarea rows={2} value={form.description} onChange={set('description')} /></Field>
        <Alert>{error}</Alert>
        <FormActions busy={busy} onCancel={onClose} label={product ? 'Save changes' : 'Add product'} />
      </form>
    </Modal>
  );
}
