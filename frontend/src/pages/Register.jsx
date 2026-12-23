import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Lock, Coins } from 'lucide-react';
import PageShell from '../components/PageShell';
import Modal from '../components/Modal';
import { toast } from '../components/Toaster';
import { Alert, Badge, EmptyState, Field, FormActions, Loading, Pagination } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { formatDateTime, formatTime } from '../utils/date';

const ENTRY = { sale: 'Cash sale', payment: 'Payment received', refund: 'Refund', in: 'Cash in', out: 'Cash out', expense: 'Expense' };
const changed = () => window.dispatchEvent(new Event('sf-register-changed'));

function Difference({ value, money }) {
  if (value === null) return <span className="subtle">Still open</span>;
  if (Math.abs(value) < 0.005) return <Badge tone="good">Balanced</Badge>;
  return <Badge tone={value < 0 ? 'bad' : 'warn'}>{money(Math.abs(value))} {value < 0 ? 'short' : 'over'}</Badge>;
}

/** Opening float, everything that moved, and what the drawer should hold. */
function DrawerSum({ register, money }) {
  const { shift, totals, expectedCash } = register;
  return (
    <dl className="totals">
      <div><dt>Opening cash</dt><dd>{money(shift.openingFloat)}</dd></div>
      {Object.entries(ENTRY).map(([type, label]) => {
        const amount = totals[type];
        if (!amount && type !== 'sale') return null;
        return <div key={type}><dt>{type === 'sale' ? 'Cash sales' : type === 'payment' ? 'Payments received' : type === 'refund' ? 'Refunds' : type === 'expense' ? 'Expenses' : label}</dt><dd>{amount < 0 && '-'}{money(Math.abs(amount))}</dd></div>;
      })}
      <div className="totals-main"><dt>Should be in drawer</dt><dd>{money(expectedCash)}</dd></div>
    </dl>
  );
}

function EntryList({ entries, money }) {
  if (entries.length === 0) return <EmptyState compact icon={Coins} title="No cash has moved yet">Cash sales and refunds you make appear here.</EmptyState>;
  return (
    <ul className="line-list">
      {entries.map((e) => (
        <li key={e._id}>
          <div><span className="strong">{ENTRY[e.type]}</span><div className="cell-sub">{e.label ? `${e.label}, ` : ''}{formatTime(e.createdAt)}</div></div>
          <span className={`num strong nowrap${e.amount < 0 ? ' text-bad' : ''}`}>{e.amount < 0 ? '-' : '+'}{money(Math.abs(e.amount))}</span>
        </li>
      ))}
    </ul>
  );
}

function OpenForm({ onOpened, symbol }) {
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/shifts/open', { openingFloat: amount });
      onOpened(res.data);
      toast('Register opened');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not open the register');
      setBusy(false);
    }
  };
  return (
    <section className="card register-closed">
      <div>
        <h2>Your register is closed</h2>
        <p className="muted">Count the cash in the drawer and open it before your first sale. Cash sales, refunds and payouts are then tracked for you, so closing up takes one count.</p>
      </div>
      <form onSubmit={submit}>
        <Field label={`Cash in the drawer now (${symbol})`}>
          <input type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" required />
        </Field>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Opening…' : 'Open register'}</button>
        <Alert>{error}</Alert>
      </form>
    </section>
  );
}

export default function Register() {
  const { user } = useAuth();
  const { money, symbol } = useSettings();
  const canManage = user?.role !== 'cashier';
  const [register, setRegister] = useState(undefined);
  const [history, setHistory] = useState({ items: [], pages: 1 });
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState('');
  const [form, setForm] = useState({ amount: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null);

  const loadHistory = () => api.get('/shifts', { params: { page } }).then((res) => setHistory(res.data)).catch(() => {});
  useEffect(() => { api.get('/shifts/current').then((res) => setRegister(res.data)).catch(() => setRegister(null)); }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadHistory(); }, [page]);

  const update = (data) => { setRegister(data); changed(); loadHistory(); };
  const openDialog = (name) => { setForm({ amount: '', note: '' }); setError(''); setDialog(name); };
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (dialog === 'close') {
        const res = await api.post('/shifts/close', { countedCash: form.amount, note: form.note });
        update(null);
        setViewing(res.data);
      } else {
        const res = await api.post('/shifts/movement', { type: dialog, amount: form.amount, note: form.note });
        update(res.data);
        toast(dialog === 'in' ? 'Cash added to the drawer' : 'Cash taken out of the drawer');
      }
      setDialog('');
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally { setBusy(false); }
  };

  const view = (shift) => api.get(`/shifts/${shift._id}`).then((res) => setViewing(res.data)).catch(() => toast('Could not open that register', 'bad'));
  const difference = register && form.amount !== '' ? Number(form.amount) - register.expectedCash : null;

  return (
    <PageShell
      title="Cash Register"
      subtitle="Track the cash drawer from opening to closing count."
      actions={register && (
        <>
          <button className="btn" onClick={() => openDialog('in')}><ArrowDownToLine size={17} /> Cash in</button>
          <button className="btn" onClick={() => openDialog('out')}><ArrowUpFromLine size={17} /> Cash out</button>
          <button className="btn btn-primary" onClick={() => openDialog('close')}><Lock size={17} /> Close register</button>
        </>
      )}
    >
      {register === undefined && <Loading />}
      {register === null && <OpenForm symbol={symbol} onOpened={update} />}
      {register && (
        <div className="register-grid">
          <section className="card panel">
            <div className="panel-head"><div><h2>Your drawer</h2><span className="muted">Open since {formatDateTime(register.shift.openedAt)}</span></div><Badge tone="good">Open</Badge></div>
            <DrawerSum register={register} money={money} />
          </section>
          <section className="card panel">
            <div className="panel-head"><h2>Cash movements</h2></div>
            <div className="register-entries"><EntryList entries={register.entries} money={money} /></div>
          </section>
        </div>
      )}

      <h2 className="section-title">{canManage ? 'All registers' : 'Your past registers'}</h2>
      {history.items.length === 0 ? (
        <EmptyState icon={Coins} title="No registers yet">Each day's register is kept here once it is opened.</EmptyState>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Cashier</th><th>Opened</th><th>Closed</th><th className="num">Expected</th><th className="num">Counted</th><th>Result</th></tr></thead>
              <tbody>
                {history.items.map((s) => (
                  <tr key={s._id} data-clickable onClick={() => view(s)}>
                    <td className="cell-main"><button type="button" className="link-btn">{s.userName}</button></td>
                    <td className="muted nowrap" data-label="Opened">{formatDateTime(s.openedAt)}</td>
                    <td className="muted nowrap" data-label="Closed">{s.closedAt ? formatDateTime(s.closedAt) : 'Not yet'}</td>
                    <td className="num" data-label="Expected">{s.expectedCash === null ? 'Not yet' : money(s.expectedCash)}</td>
                    <td className="num strong" data-label="Counted">{s.countedCash === null ? 'Not yet' : money(s.countedCash)}</td>
                    <td className="cell-status"><Difference value={s.difference} money={money} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={history.pages} onChange={setPage} />
        </>
      )}

      {dialog && (
        <Modal title={{ in: 'Cash in', out: 'Cash out', close: 'Close register' }[dialog]} onClose={() => setDialog('')} width={420}>
          <form onSubmit={submit} className="stack">
            <div className="summary-line"><span>Should be in drawer</span><b>{money(register.expectedCash)}</b></div>
            <Field label={dialog === 'close' ? `Cash you counted (${symbol})` : `Amount (${symbol})`}>
              <input type="number" inputMode="decimal" min="0" step="0.01" value={form.amount} onChange={set('amount')} required autoFocus />
            </Field>
            {dialog === 'close' && difference !== null && (
              <div className="summary-line"><span>Result</span><Difference value={Math.round(difference * 100) / 100} money={money} /></div>
            )}
            <Field label={dialog === 'close' ? 'Note (optional)' : 'Reason'}>
              <input value={form.note} onChange={set('note')} required={dialog !== 'close'} placeholder={{ in: 'More change from the safe…', out: 'Bank deposit, supplier paid…', close: '' }[dialog]} />
            </Field>
            <Alert>{error}</Alert>
            <FormActions busy={busy} onCancel={() => setDialog('')} label={{ in: 'Add cash', out: 'Take cash out', close: 'Close register' }[dialog]} />
          </form>
        </Modal>
      )}

      {viewing && (
        <Modal title={`${viewing.shift.userName}'s register`} onClose={() => setViewing(null)} width={520}>
          <div className="stack">
            <p className="muted">{formatDateTime(viewing.shift.openedAt)}{viewing.shift.closedAt && ` to ${formatDateTime(viewing.shift.closedAt)}`}</p>
            <DrawerSum register={viewing} money={money} />
            {viewing.shift.status === 'closed' && (
              <div className="balance"><span>Counted <strong>{money(viewing.shift.countedCash)}</strong></span><Difference value={viewing.shift.difference} money={money} /></div>
            )}
            {viewing.shift.note && <p className="muted"><strong>Note: </strong>{viewing.shift.note}</p>}
            <div><h3 className="section-label">Cash movements</h3><EntryList entries={viewing.entries} money={money} /></div>
          </div>
        </Modal>
      )}
    </PageShell>
  );
}
