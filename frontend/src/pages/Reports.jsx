import { useEffect, useState } from 'react';
import { TrendingUp, Banknote, Percent, ShoppingBag, FileDown, BarChart3 } from 'lucide-react';
import PageShell from '../components/PageShell';
import StatCard from '../components/StatCard';
import StatGrid from '../components/StatGrid';
import ColumnChart from '../components/ColumnChart';
import { EmptyState, Loading } from '../components/ui';
import api from '../api/axios';
import { formatMoney } from '../utils/currency';
import { exportToCSV } from '../utils/csv';
import { revenueTimeline } from '../utils/series';

const UNIT_TITLE = { day: 'Revenue by day', week: 'Revenue by week', month: 'Revenue by month' };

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

// Local calendar date, so "today" is right in every time zone.
function toInputDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function Reports() {
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const [from, setFrom] = useState(toInputDate(monthStart));
  const [to, setTo] = useState(toInputDate(today));
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [symbol, setSymbol] = useState('$');

  useEffect(() => {
    api.get('/settings').then((res) => setSymbol(res.data.currencySymbol || '$'));
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .get('/reports/summary', { params: { from, to } })
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, [from, to]);

  const exportCsv = () => {
    if (!data) return;
    exportToCSV(
      `sales-report-${from}-to-${to}.csv`,
      data.daily.map((d) => ({ Date: d._id, Revenue: d.revenue, Sales: d.salesCount }))
    );
  };

  const money = (n) => formatMoney(n, symbol);
  const presets = [
    ['7 days', toInputDate(new Date(today.getTime() - 6 * 86400000))],
    ['30 days', toInputDate(new Date(today.getTime() - 29 * 86400000))],
    ['This month', toInputDate(monthStart)],
    ['This year', toInputDate(new Date(today.getFullYear(), 0, 1))],
  ];
  const timeline = data ? revenueTimeline(data.daily, from, to) : null;

  return (
    <PageShell
      title="Reports & Analytics"
      subtitle="Revenue, profit and performance across any date range."
      actions={<button className="btn" onClick={exportCsv} disabled={!data}><FileDown size={17} /> Export CSV</button>}
    >
      <div className="toolbar report-filters">
        <div className="segmented" role="group" aria-label="Date range">
          {presets.map(([label, start]) => (
            <button key={label} type="button" aria-pressed={from === start && to === toInputDate(today)} onClick={() => { setFrom(start); setTo(toInputDate(today)); }}>{label}</button>
          ))}
        </div>
        <div className="date-range">
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
          <span className="subtle">to</span>
          <input type="date" value={to} min={from} max={toInputDate(today)} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        </div>
      </div>

      {!data ? (
        loading ? <Loading /> : <EmptyState icon={BarChart3} title="Couldn't load this report">Pick another range, or reload the page.</EmptyState>
      ) : (
        <div className={loading ? 'is-refreshing' : ''}>
          <StatGrid>
            <StatCard featured label="Revenue" value={money(data.totals.revenue)} sub={data.totals.refunded > 0 ? `After ${money(data.totals.refunded)} refunded` : 'Net of refunds'} icon={Banknote} />
            <StatCard label="Profit" value={money(data.totals.profit)} sub={`Cost ${money(data.totals.cost)}`} icon={TrendingUp} tone="good" />
            <StatCard label="Margin" value={`${data.totals.marginPct.toFixed(1)}%`} sub="Profit ÷ revenue" icon={Percent} tone="violet" />
            <StatCard label="Sales" value={data.totals.salesCount} sub={`${data.totals.itemsSold} items sold`} icon={ShoppingBag} tone="info" />
          </StatGrid>

          <section className="card panel report-chart">
            <div className="panel-head"><h2>{UNIT_TITLE[timeline.unit]}</h2></div>
            {data.daily.length === 0 ? (
              <EmptyState compact icon={BarChart3} title="No sales in this range">Try a wider date range.</EmptyState>
            ) : (
              <ColumnChart data={timeline.points} formatValue={money} symbol={symbol} caption={UNIT_TITLE[timeline.unit]} />
            )}
          </section>

          {data.daily.length > 0 && (
            <div className="report-grid">
              <ReportTable title="By category" columns={['Category', 'Qty', 'Revenue', 'Profit']} rows={data.byCategory.map((c) => [c._id, c.qty, money(c.revenue), money(c.profit)])} />
              <ReportTable title="By cashier" columns={['Cashier', 'Sales', 'Revenue']} rows={data.byCashier.map((c) => [c._id || 'Unknown', c.salesCount, money(c.revenue)])} />
              <ReportTable className="wide" title="Top products" columns={['Product', 'Sold', 'Revenue', 'Profit']} rows={data.topProducts.map((p) => [p._id, p.qty, money(p.revenue), money(p.profit)])} />
            </div>
          )}
        </div>
      )}
    </PageShell>
  );
}
