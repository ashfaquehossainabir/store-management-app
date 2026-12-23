import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import PageShell from '../components/PageShell';
import { Alert, Field, Loading } from '../components/ui';
import api from '../api/axios';

const CURRENCIES = [
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GBP', symbol: '£' },
  { code: 'BDT', symbol: 'Tk' },
  { code: 'INR', symbol: '₹' },
  { code: 'PKR', symbol: '₨' },
  { code: 'CAD', symbol: 'CA$' },
  { code: 'AUD', symbol: 'A$' },
];

export default function Settings() {
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/settings').then((res) => setForm(res.data)).finally(() => setLoading(false));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const res = await api.put('/settings', form);
      setForm(res.data);
      window.dispatchEvent(new CustomEvent('sf-settings-saved', { detail: res.data }));
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save settings');
    } finally { setBusy(false); }
  };

  const setCurrency = (code) => {
    const c = CURRENCIES.find((x) => x.code === code);
    setForm({ ...form, currency: code, currencySymbol: c?.symbol || form.currencySymbol });
  };

  if (loading || !form) {
    return (
      <PageShell title="Store Settings"><Loading /></PageShell>
    );
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const setNumber = (key) => (e) => setForm({ ...form, [key]: Number(e.target.value) });

  return (
    <PageShell title="Store Settings" subtitle="Your store profile, currency and invoicing.">
      <form onSubmit={submit} className="card settings">
        <section className="settings-section">
          <div>
            <h2>Store profile</h2>
            <p className="muted">Printed on receipts and PDF invoices.</p>
          </div>
          <div className="stack">
            <div className="grid-2">
              <Field label="Store name"><input value={form.storeName} onChange={set('storeName')} required /></Field>
              <Field label="Store type"><input value={form.storeType} onChange={set('storeType')} placeholder="Grocery, retail, pharmacy…" /></Field>
            </div>
            <Field label="Address"><input value={form.address} onChange={set('address')} /></Field>
            <div className="grid-2">
              <Field label="Phone"><input type="tel" value={form.phone} onChange={set('phone')} /></Field>
              <Field label="Email"><input type="email" value={form.email} onChange={set('email')} /></Field>
            </div>
          </div>
        </section>

        <section className="settings-section">
          <div>
            <h2>Currency and tax</h2>
            <p className="muted">Used for every price and new sale.</p>
          </div>
          <div className="grid-3">
            <Field label="Currency">
              <select value={form.currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
              </select>
            </Field>
            <Field label="Symbol"><input value={form.currencySymbol} onChange={set('currencySymbol')} /></Field>
            <Field label="Tax rate (%)"><input type="number" inputMode="decimal" min="0" step="0.01" value={form.taxRate} onChange={setNumber('taxRate')} /></Field>
          </div>
        </section>

        <section className="settings-section">
          <div>
            <h2>Invoices and stock</h2>
            <p className="muted">Defaults for numbering and stock alerts.</p>
          </div>
          <div className="grid-2">
            <Field label="Invoice number prefix"><input value={form.invoicePrefix} onChange={set('invoicePrefix')} /></Field>
            <Field label="Low stock threshold"><input type="number" inputMode="numeric" min="0" value={form.lowStockThreshold} onChange={setNumber('lowStockThreshold')} /></Field>
          </div>
        </section>

        <div className="settings-foot">
          <Alert>{error}</Alert>
          <Alert tone="good">{saved && 'Settings saved.'}</Alert>
          <button type="submit" className="btn btn-primary" disabled={busy}><Save size={17} /> {busy ? 'Saving…' : 'Save settings'}</button>
        </div>
      </form>
    </PageShell>
  );
}
