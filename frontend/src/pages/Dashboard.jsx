import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Package, TrendingUp, ClipboardList, PackageCheck, Receipt, CreditCard, ServerCog } from 'lucide-react';
import PageShell from '../components/PageShell';
import ColumnChart from '../components/ColumnChart';
import Delta from '../components/Delta';
import ShareBar from '../components/ShareBar';
import { Avatar, Badge, EmptyState, Loading, PaymentBadge } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { paymentLabel } from '../utils/payments';
import { lastDays, todayByHour } from '../utils/series';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function greeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 14) return 'Good noon';
  if (h >= 14 && h < 17) return 'Good afternoon';
  if (h >= 17 && h < 21) return 'Good evening';
  return 'Good night';
}

function DailyGoal({ revenue, goal, money, isAdmin }) {
  if (!(goal > 0)) {
    return isAdmin ? <Link to="/settings" className="today-goal-link">Set a daily sales goal</Link> : null;
  }
  const pct = Math.round((revenue / goal) * 100);
  return (
    <div className="today-goal">
      <div><span>{pct >= 100 ? 'Goal reached' : `${pct}% of today's goal`}</span><span className="mono">{money(goal)}</span></div>
      <span className="meter"><i style={{ width: `${Math.min(100, pct)}%` }} /></span>
    </div>
  );
}

function Figure({ label, value, children, to, bad = false }) {
  const body = (
    <>
      <span className="figure-label">{label}</span>
      <strong className={bad ? 'text-bad' : ''}>{value}</strong>
      <span className="figure-sub">{children}</span>
    </>
  );
  return to ? <Link to={to} className="figure">{body}</Link> : <div className="figure">{body}</div>;
}

export default function Dashboard() {
  const { user } = useAuth();
  const { money, symbol } = useSettings();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [lowStock, setLowStock] = useState([]);
  const [days, setDays] = useState(7);
  const canManage = user?.role === 'admin' || user?.role === 'manager';

  useEffect(() => {
    api.get('/dashboard/summary').then((res) => setData(res.data)).catch(() => setFailed(true));
    api.get('/dashboard/low-stock').then((res) => setLowStock(res.data)).catch(() => {});
  }, []);

  if (!data) {
    return (
      <PageShell title="Dashboard">
        {failed ? <EmptyState icon={TrendingUp} title="Couldn't load the dashboard">Check your connection and reload the page.</EmptyState> : <Loading />}
      </PageShell>
    );
  }

  // Servers from before v12 answer without these, which means only the frontend was updated.
  if (!data.today || !data.daily || !data.hourly) {
    return (
      <PageShell title="Dashboard">
        <EmptyState icon={ServerCog} title="The server needs an update">
          This app is newer than the server it is connected to. Deploy the backend folder from the same version, then reload the page.
        </EmptyState>
      </PageShell>
    );
  }

  const series = lastDays(data.daily, data.today, days);
  const topQty = Math.max(...data.topProducts.map((p) => p.quantitySold), 1);

  return (
    <PageShell
      title={`${greeting()}, ${user?.name?.split(' ')[0] || ''}`}
      subtitle={new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
      actions={<Link to="/pos" className="btn btn-primary"><ShoppingCart size={17} /> New sale</Link>}
    >
      <section className="today">
        <div className="today-figure">
          <h2>Today's sales</h2>
          <strong className="mono">{money(data.todayRevenue)}</strong>
          <p>{plural(data.todaySales, 'sale')}{data.todaySales > 0 && `, ${money(data.todayRevenue / data.todaySales)} on average`}</p>
          <Delta now={data.todayRevenue} before={data.yesterdayRevenue} than="yesterday by now" />
          <DailyGoal revenue={data.todayRevenue} goal={data.dailyGoal} money={money} isAdmin={user?.role === 'admin'} />
        </div>
        <div className="today-chart">
          <h2>By hour</h2>
          <ColumnChart data={todayByHour(data.hourly)} formatValue={money} symbol={symbol} caption="Today's sales by hour" />
        </div>
      </section>

      <section className="card figures" aria-label="Store at a glance">
        <Figure label="This month" value={money(data.monthRevenue)}><Delta now={data.monthRevenue} before={data.lastMonthRevenue} than="last month" /></Figure>
        {data.profit ? (
          <Figure label="Net profit this month" value={money(data.profit.net)} to="/reports" bad={data.profit.net < 0}>After {money(data.profit.expenses)} of expenses</Figure>
        ) : (
          <Figure label="Sales this month" value={data.monthSales}>{plural(data.totalCustomers, 'customer')} on file</Figure>
        )}
        <Figure label="Owed by customers" value={money(data.due.amount)} to="/customers?owing=1">{plural(data.due.count, 'unpaid invoice')}</Figure>
        <Figure label="Low or out of stock" value={data.lowStockCount} to="/products?status=low">{data.outOfStockCount > 0 ? `${data.outOfStockCount} out of stock` : `of ${plural(data.totalProducts, 'product')}`}</Figure>
      </section>

      <div className="dash-grid">
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h2>Sales trend</h2>
              <span className="muted">{money(series.reduce((sum, d) => sum + d.value, 0))} in {days} days</span>
            </div>
            <div className="segmented" role="group" aria-label="Period">
              {[7, 30].map((n) => <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)}>{n} days</button>)}
            </div>
          </div>
          {data.daily.length === 0 ? (
            <EmptyState compact icon={TrendingUp} title="No sales yet">Ring up a sale and it will show here.</EmptyState>
          ) : (
            <ColumnChart highlightLast data={series} formatValue={money} symbol={symbol} caption={`Sales for each of the last ${days} days`} />
          )}
        </section>

        <section className="card panel">
          <div className="panel-head">
            <h2>Running low</h2>
            {data.lowStockCount > 0 && <Badge tone="warn">{plural(data.lowStockCount, 'item')}</Badge>}
          </div>
          {data.lowStockCount === 0 ? (
            <EmptyState compact icon={PackageCheck} title="Stock looks healthy">Nothing is below its reorder level.</EmptyState>
          ) : (
            <>
              <ul className="stock-list">
                {lowStock.slice(0, 5).map((p) => (
                  <li key={p._id}>
                    <div>
                      <span className="strong truncate">{p.name}</span>
                      <span className="num nowrap"><b className={p.stock <= 0 ? 'text-bad' : ''}>{p.stock}</b> <span className="subtle">left, reorder at {p.reorderLevel}</span></span>
                    </div>
                    <span className="meter warn"><i style={{ width: `${Math.min(100, (p.stock / Math.max(p.reorderLevel, 1)) * 100)}%` }} /></span>
                  </li>
                ))}
              </ul>
              {canManage && (
                <Link to="/purchases?reorder=1" className="btn btn-block"><ClipboardList size={17} /> Reorder these</Link>
              )}
            </>
          )}
        </section>

        <section className="card panel-table">
          <div className="panel-head">
            <h2>Recent sales</h2>
            <Link to="/invoices" className="link">View all</Link>
          </div>
          {data.recentSales.length === 0 ? (
            <EmptyState compact icon={Receipt} title="No sales yet">Your latest invoices will appear here.</EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="mini-table">
                <thead><tr><th>Invoice</th><th>Customer</th><th>Payment</th><th className="num">Total</th></tr></thead>
                <tbody>
                  {data.recentSales.map((s) => (
                    <tr key={s._id}>
                      <td className="cell-main"><Link to={`/invoices/${s._id}`} className="link">{s.invoiceNumber}</Link></td>
                      <td><span className="customer"><Avatar small name={s.customerName} />{s.customerName}</span></td>
                      <td><PaymentBadge sale={s} /></td>
                      <td className="num strong">{money(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="dash-stack">
          <section className="card panel">
            <div className="panel-head"><h2>Best sellers</h2><span className="muted">30 days</span></div>
            {data.topProducts.length === 0 ? (
              <EmptyState compact icon={Package} title="No sales recorded yet" />
            ) : (
              <ol className="stock-list rank-list">
                {data.topProducts.map((p) => (
                  <li key={p._id}>
                    <div>
                      <span className="strong truncate">{p._id}</span>
                      <span className="num nowrap"><b>{p.quantitySold}</b> <span className="subtle">sold</span></span>
                    </div>
                    <span className="meter"><i style={{ width: `${(p.quantitySold / topQty) * 100}%` }} /></span>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <section className="card panel">
            <div className="panel-head"><h2>How customers paid</h2><span className="muted">This month</span></div>
            {data.payments.length === 0 ? (
              <EmptyState compact icon={CreditCard} title="No payments this month" />
            ) : (
              <ShareBar rows={data.payments.map((p) => ({ label: paymentLabel(p._id), value: p.revenue }))} formatValue={money} />
            )}
          </section>
        </div>
      </div>
    </PageShell>
  );
}
