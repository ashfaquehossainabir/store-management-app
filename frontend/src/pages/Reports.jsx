import { useEffect, useState } from 'react';
import { FileDown, BarChart3, Boxes } from 'lucide-react';
import PageShell from '../components/PageShell';
import ColumnChart from '../components/ColumnChart';
import Delta from '../components/Delta';
import ShareBar from '../components/ShareBar';
import { EmptyState, Loading } from '../components/ui';
import api from '../api/axios';
import { useSettings } from '../hooks/useSettings';
import { exportToCSV } from '../utils/csv';
import { daysAgo, toInputDate } from '../utils/date';
import { paymentLabel } from '../utils/payments';
import { revenueTimeline } from '../utils/series';

const UNIT_TITLE = { day: 'Sales by day', week: 'Sales by week', month: 'Sales by month' };

function ReportTable({ title, columns, rows, className = '' }) {
  return (
    <section className={`card panel-table ${className}`}>
      <div className="panel-head"><h2>{title}</h2></div>
      <div className="table-wrap">
        <table className="mini-table">
          <thead><tr>{columns.map((c, i) => <th key={c} className={i > 0 ? 'num' : ''}>{c}</th>)}</tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[0]}>{row.map((cell, i) => <td key={columns[i]} className={i > 0 ? 'num' : 'strong'}>{cell}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const Figure = ({ label, value, children, bad }) => (
  <div className="figure"><span className="figure-label">{label}</span><strong className={bad ? 'text-bad' : ''}>{value}</strong><span className="figure-sub">{children}</span></div>
);

/** From money in to money kept, one line at a time. */
function ProfitStatement({ totals, expenses, money }) {
  const minus = (n) => `-${money(n)}`;
  return (
    <section className="card panel">
      <div className="panel-head"><h2>Profit statement</h2></div>
      <dl className="totals statement">
        <div><dt>Sales</dt><dd>{money(totals.grossRevenue)}</dd></div>
        {totals.refunded > 0 && <div><dt>Refunds</dt><dd>{minus(totals.refunded)}</dd></div>}
        {totals.tax > 0 && <div><dt>Tax collected</dt><dd>{minus(totals.tax)}</dd></div>}
        <div><dt>Cost of goods sold</dt><dd>{minus(totals.cost)}</dd></div>
        <div className="statement-sum"><dt>Gross profit</dt><dd>{money(totals.profit)}</dd></div>
        {expenses.map((e) => <div key={e._id}><dt>{e._id}</dt><dd>{minus(e.amount)}</dd></div>)}
        <div className="totals-main"><dt>Net profit</dt><dd className={totals.netProfit < 0 ? 'text-bad' : ''}>{totals.netProfit < 0 ? minus(-totals.netProfit) : money(totals.netProfit)}</dd></div>
      </dl>
    </section>
  );
}

function SalesReport({ money, symbol }) {
  const today = toInputDate(new Date());
  const monthStart = `${today.slice(0, 7)}-01`;
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!from || !to) return undefined;
    let live = true;
    setLoading(true);
    api
      .get('/reports/summary', { params: { from, to } })
      .then((res) => live && setData(res.data))
      .catch(() => live && setData(null))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [from, to]);

  const presets = [['7 days', daysAgo(6)], ['30 days', daysAgo(29)], ['This month', monthStart], ['This year', `${today.slice(0, 4)}-01-01`]];
  const timeline = data ? revenueTimeline(data.daily, data.range.from, data.range.to) : null;
  const t = data?.totals;

  return (
    <>
      <div className="toolbar report-filters">
        <div className="segmented" role="group" aria-label="Date range">
          {presets.map(([label, start]) => (
            <button key={label} type="button" aria-pressed={from === start && to === today} onClick={() => { setFrom(start); setTo(today); }}>{label}</button>
          ))}
        </div>
        <div className="date-range">
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
          <span className="subtle">to</span>
          <input type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        </div>
        <button className="btn" disabled={!data?.daily.length} onClick={() => exportToCSV(`sales-report-${from}-to-${to}.csv`, data.daily.map((d) => ({ Date: d._id, Revenue: d.revenue, Sales: d.salesCount })))}><FileDown size={17} /> Export CSV</button>
      </div>

      {!data ? (
        loading ? <Loading /> : <EmptyState icon={BarChart3} title="Couldn't load this report">Pick another range, or reload the page.</EmptyState>
      ) : (
        <div className={loading ? 'is-refreshing' : ''}>
          <section className="card figures" aria-label="Summary">
            <Figure label="Sales" value={money(t.revenue)}><Delta now={t.revenue} before={data.previous.revenue} than="the period before" /></Figure>
            <Figure label="Net profit" value={money(t.netProfit)} bad={t.netProfit < 0}>After {money(t.expenses)} of expenses</Figure>
            <Figure label="Gross margin" value={`${t.marginPct.toFixed(1)}%`}>Before expenses and tax</Figure>
            <Figure label="Number of sales" value={t.salesCount}>{t.itemsSold} items, {money(t.salesCount ? t.revenue / t.salesCount : 0)} average</Figure>
          </section>

          <section className="card panel report-chart">
            <div className="panel-head"><h2>{UNIT_TITLE[timeline.unit]}</h2></div>
            {data.daily.length === 0 ? (
              <EmptyState compact icon={BarChart3} title="No sales in this range">Try a wider date range.</EmptyState>
            ) : (
              <ColumnChart data={timeline.points} formatValue={money} symbol={symbol} caption={UNIT_TITLE[timeline.unit]} />
            )}
          </section>

          {(data.daily.length > 0 || data.expenses.length > 0) && (
            <div className="report-grid">
              <ProfitStatement totals={t} expenses={data.expenses} money={money} />
              {data.byPayment.length > 0 && (
                <section className="card panel">
                  <div className="panel-head"><h2>How customers paid</h2></div>
                  <ShareBar rows={data.byPayment.map((p) => ({ label: paymentLabel(p._id), value: p.revenue }))} formatValue={money} />
                </section>
              )}
              {data.daily.length > 0 && (
                <>
                  <ReportTable title="By category" columns={['Category', 'Qty', 'Sales', 'Profit']} rows={data.byCategory.map((c) => [c._id, c.qty, money(c.revenue), money(c.profit)])} />
                  <ReportTable title="By cashier" columns={['Cashier', 'Sales', 'Amount']} rows={data.byCashier.map((c) => [c._id || 'Unknown', c.salesCount, money(c.revenue)])} />
                  <ReportTable className="wide" title="Top products" columns={['Product', 'Sold', 'Sales', 'Profit']} rows={data.topProducts.map((p) => [p._id, p.qty, money(p.revenue), money(p.profit)])} />
                </>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function StockReport({ money }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { api.get('/reports/inventory').then((res) => setData(res.data)).catch(() => setFailed(true)); }, []);

  if (failed) return <EmptyState icon={Boxes} title="Couldn't load this report">Reload the page to try again.</EmptyState>;
  if (!data) return <Loading />;
  const { totals } = data;
  if (totals.products === 0) return <EmptyState icon={Boxes} title="No products yet">Add products to see what your stock is worth.</EmptyState>;
  return (
    <>
      <section className="card figures" aria-label="Stock summary">
        <Figure label="Stock at cost" value={money(totals.cost)}>What you paid for it</Figure>
        <Figure label="Stock at sell price" value={money(totals.retail)}>If all of it sells</Figure>
        <Figure label="Profit on the shelf" value={money(totals.retail - totals.cost)}>Before expenses and tax</Figure>
        <Figure label="Units in stock" value={totals.units}>{totals.products} products</Figure>
      </section>
      <div className="report-grid">
        <ReportTable title="Stock value by category" columns={['Category', 'Units', 'At cost', 'At sell price']} rows={data.byCategory.map((c) => [c._id, c.units, money(c.cost), money(c.retail)])} />
        {data.slow.length > 0 ? (
          <ReportTable title="Not sold in 30 days" columns={['Product', 'In stock', 'Tied up']} rows={data.slow.map((p) => [p.name, `${p.stock} ${p.unit}`, money(p.value)])} />
        ) : (
          <section className="card panel"><div className="panel-head"><h2>Not sold in 30 days</h2></div><EmptyState compact icon={Boxes} title="Nothing is sitting still">Products in stock for over 30 days without a sale appear here.</EmptyState></section>
        )}
      </div>
    </>
  );
}

export default function Reports() {
  const { money, symbol } = useSettings();
  const [tab, setTab] = useState('sales');
  return (
    <PageShell
      title="Reports"
      subtitle="Sales, profit and stock value."
      actions={
        <div className="segmented" role="group" aria-label="Report">
          <button type="button" aria-pressed={tab === 'sales'} onClick={() => setTab('sales')}>Sales and profit</button>
          <button type="button" aria-pressed={tab === 'stock'} onClick={() => setTab('stock')}>Stock value</button>
        </div>
      }
    >
      {tab === 'sales' ? <SalesReport money={money} symbol={symbol} /> : <StockReport money={money} />}
    </PageShell>
  );
}
