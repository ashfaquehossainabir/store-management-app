import { useEffect, useState } from 'react';
import { DatabaseBackup, Save } from 'lucide-react';
import PageShell from '../components/PageShell';
import { Alert, Field, Loading } from '../components/ui';
import { toast } from '../components/Toaster';
import api from '../api/axios';
import { downloadBlob } from '../utils/download';
import { toInputDate } from '../utils/date';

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
  const [error, setError] = useState('');
  const [backingUp, setBackingUp] = useState(false);

  useEffect(() => {
    api.get('/settings').then((res) => setForm(res.data)).finally(() => setLoading(false));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.put('/settings', form);
      setForm(res.data);
      window.dispatchEvent(new CustomEvent('sf-settings-saved', { detail: res.data }));
      toast('Settings saved');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save settings');
    } finally { setBusy(false); }
  };

  const backup = async () => {
    setBackingUp(true);
    try {
      await downloadBlob(api.get('/backup', { responseType: 'blob' }), `storeflow-backup-${toInputDate(new Date())}.json`);
    } catch {
      toast('Could not prepare the backup', 'bad');
    } finally { setBackingUp(false); }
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
            <h2>Sales and receipts</h2>
            <p className="muted">The goal shows on the dashboard. Set it to 0 to hide it.</p>
          </div>
          <div className="stack">
            <div className="grid-2">
              <Field label={`Daily sales goal (${form.currencySymbol})`}><input type="number" inputMode="decimal" min="0" step="any" value={form.dailyGoal ?? 0} onChange={setNumber('dailyGoal')} /></Field>
              <Field label="Invoice number prefix"><input value={form.invoicePrefix} onChange={set('invoicePrefix')} /></Field>
            </div>
            <Field label="Message at the bottom of receipts"><input value={form.receiptFooter ?? ''} onChange={set('receiptFooter')} maxLength={120} /></Field>
          </div>
        </section>

        <section className="settings-section">
          <div>
            <h2>Stock alerts</h2>
            <p className="muted">When the bell in the top bar should warn you.</p>
          </div>
          <div className="grid-2">
            <Field label="Reorder level for new products"><input type="number" inputMode="numeric" min="0" value={form.lowStockThreshold} onChange={setNumber('lowStockThreshold')} /></Field>
            <Field label="Warn before expiry (days)"><input type="number" inputMode="numeric" min="0" value={form.expiryAlertDays ?? 30} onChange={setNumber('expiryAlertDays')} /></Field>
          </div>
        </section>

        <section className="settings-section">
          <div>
            <h2>Backup</h2>
            <p className="muted">A copy of all your store's data in one file. Passwords are not included.</p>
          </div>
          <div><button type="button" className="btn" onClick={backup} disabled={backingUp}><DatabaseBackup size={17} /> {backingUp ? 'Preparing…' : 'Download backup'}</button></div>
        </section>

        <div className="settings-foot">
          <Alert>{error}</Alert>
          <button type="submit" className="btn btn-primary" disabled={busy}><Save size={17} /> {busy ? 'Saving…' : 'Save settings'}</button>
        </div>
      </form>
    </PageShell>
  );
}
