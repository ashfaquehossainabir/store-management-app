import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileDown, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import SearchInput from '../components/SearchInput';
import ShareBar from '../components/ShareBar';
import { toast } from '../components/Toaster';
import { Alert, EmptyState, Field, FormActions, IconButton, Loading, Pagination } from '../components/ui';
import api from '../api/axios';
import { useDebounce } from '../hooks/useDebounce';
import { useSettings } from '../hooks/useSettings';
import { exportToCSV } from '../utils/csv';
import { daysAgo, formatDate, toInputDate } from '../utils/date';
import { MONEY_METHODS, paymentLabel } from '../utils/payments';

const CATEGORIES = ['Rent', 'Salaries', 'Utilities', 'Transport', 'Supplies', 'Repairs', 'Marketing', 'Taxes and fees', 'Other'];
const emptyForm = () => ({ description: '', amount: '', category: 'Supplies', date: toInputDate(new Date()), paymentMethod: 'cash', fromRegister: false });

function periods() {
  const now = new Date();
  const today = toInputDate(now);
  return [
    ['This month', toInputDate(new Date(now.getFullYear(), now.getMonth(), 1)), today],
    ['Last month', toInputDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)), toInputDate(new Date(now.getFullYear(), now.getMonth(), 0))],
    ['90 days', daysAgo(89), today],
    ['This year', toInputDate(new Date(now.getFullYear(), 0, 1)), today],
  ];
}

export default function Expenses() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { money, symbol } = useSettings();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [category, setCategory] = useState('');
  const [period, setPeriod] = useState(0);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null, 'new' or an expense
  const [form, setForm] = useState(emptyForm);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [, from, to] = periods()[period];
  const params = { search: debouncedSearch || undefined, category: category || undefined, from, to };

  const load = () => {
    setLoading(true);
    api.get('/expenses', { params: { ...params, page } }).then((res) => setData(res.data)).catch(() => setError('Could not load expenses')).finally(() => setLoading(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [debouncedSearch, category, period, page]);
  useEffect(() => setPage(1), [debouncedSearch, category, period]);

  const openForm = (expense) => {
    setEditing(expense || 'new');
    setForm(expense ? { description: expense.description, amount: expense.amount, category: expense.category, date: toInputDate(expense.date), paymentMethod: expense.paymentMethod, fromRegister: expense.fromRegister } : emptyForm());
    setError('');
  };
  useEffect(() => {
    if (searchParams.get('new') !== '1') return;
    openForm(null);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing === 'new') await api.post('/expenses', form);
      else await api.put(`/expenses/${editing._id}`, form);
      setEditing(null);
      toast('Expense saved');
      window.dispatchEvent(new Event('sf-register-changed'));
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save the expense');
    } finally { setBusy(false); }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await api.delete(`/expenses/${deleting._id}`);
      toast('Expense deleted');
      window.dispatchEvent(new Event('sf-register-changed'));
      load();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete the expense', 'bad');
    } finally { setBusy(false); setDeleting(null); }
  };

  const exportCsv = async () => {
    const res = await api.get('/expenses', { params: { ...params, export: 'true' } });
    exportToCSV('expenses.csv', res.data.items.map((x) => ({ Date: toInputDate(x.date), Description: x.description, Category: x.category, Amount: x.amount, 'Paid by': paymentLabel(x.paymentMethod), 'Recorded by': x.recordedByName })));
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const filtered = search || category;

  return (
    <PageShell
      title="Expenses"
      subtitle="Rent, bills and other running costs. They come off your profit in Reports."
      actions={
        <>
          <button className="btn" onClick={exportCsv} disabled={!data?.items.length}><FileDown size={17} /> Export CSV</button>
          <button className="btn btn-primary" onClick={() => openForm(null)}><Plus size={17} /> New expense</button>
        </>
      }
    >
      <div className="toolbar">
        <div className="segmented" role="group" aria-label="Period">
          {periods().map(([label], i) => <button key={label} type="button" aria-pressed={period === i} onClick={() => setPeriod(i)}>{label}</button>)}
        </div>
        <SearchInput value={search} onChange={setSearch} placeholder="Search description…" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      {error && !editing && <Alert standalone>{error}</Alert>}

      {!data ? (loading && <Loading />) : data.items.length === 0 ? (
        <EmptyState icon={Wallet} title={filtered ? 'No expenses match' : 'No expenses in this period'}>{filtered ? 'Try a different search or category.' : 'Record what the store spends to see your real profit.'}</EmptyState>
      ) : (
        <div className={`expense-grid${loading ? ' is-refreshing' : ''}`}>
          <section className="card panel expense-summary">
            <div className="panel-head"><h2>Spent</h2><strong className="head-figure">{money(data.amount)}</strong></div>
            <ShareBar rows={data.byCategory.map((c) => ({ label: c._id, value: c.amount }))} formatValue={money} />
          </section>
          <div>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Expense</th><th>Category</th><th>Paid by</th><th className="num">Amount</th><th className="num">Actions</th></tr></thead>
                <tbody>
                  {data.items.map((x) => (
                    <tr key={x._id}>
                      <td className="cell-main cell-clip">{x.description}<div className="cell-sub">{formatDate(x.date)}</div></td>
                      <td className="muted" data-label="Category">{x.category}</td>
                      <td className="muted" data-label="Paid by">{paymentLabel(x.paymentMethod)}{x.fromRegister && ', from register'}</td>
                      <td className="num strong" data-label="Amount">{money(x.amount)}</td>
                      <td className="cell-actions">
                        <div className="row-actions">
                          <IconButton label={`Edit ${x.description}`} icon={Pencil} onClick={() => openForm(x)} />
                          <IconButton label={`Delete ${x.description}`} icon={Trash2} className="danger" onClick={() => setDeleting(x)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} pages={data.pages} onChange={setPage} />
          </div>
        </div>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'New expense' : 'Edit expense'} onClose={() => setEditing(null)} width={500}>
          <form onSubmit={submit} className="stack">
            <Field label="What was it for?"><input value={form.description} onChange={set('description')} placeholder="Electricity bill, delivery bags…" required autoFocus /></Field>
            <div className="grid-2 keep-2">
              <Field label={`Amount (${symbol})`}><input type="number" inputMode="decimal" min="0.01" step="0.01" value={form.amount} onChange={set('amount')} required /></Field>
              <Field label="Date"><input type="date" value={form.date} max={toInputDate(new Date())} onChange={set('date')} required /></Field>
            </div>
            <div className="grid-2 keep-2">
              <Field label="Category"><select value={form.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Paid by"><select value={form.paymentMethod} onChange={set('paymentMethod')}>{MONEY_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></Field>
            </div>
            {form.paymentMethod === 'cash' && (
              <label className="check"><input type="checkbox" checked={form.fromRegister} onChange={(e) => setForm({ ...form, fromRegister: e.target.checked })} /> Paid from the register</label>
            )}
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setEditing(null)} label="Save expense" />
          </form>
        </Modal>
      )}
      {deleting && <ConfirmModal title="Delete expense?" message={`This will permanently delete "${deleting.description}" (${money(deleting.amount)}).`} confirmLabel="Delete expense" busy={busy} onConfirm={confirmDelete} onClose={() => setDeleting(null)} />}
    </PageShell>
  );
}
