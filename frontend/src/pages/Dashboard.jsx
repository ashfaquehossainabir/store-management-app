import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Package, Users, TrendingUp, ClipboardList, PackageCheck, Receipt, Banknote } from 'lucide-react';
import PageShell from '../components/PageShell';
import StatCard from '../components/StatCard';
import StatGrid from '../components/StatGrid';
import ColumnChart from '../components/ColumnChart';
import { Avatar, Badge, EmptyState, Loading, PaymentBadge } from '../components/ui';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/currency';
import { lastSevenDays } from '../utils/series';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function Dashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [symbol, setSymbol] = useState('$');
  const [lowStock, setLowStock] = useState([]);
  const canManage = user?.role === 'admin' || user?.role === 'manager';

  useEffect(() => {
    Promise.all([api.get('/dashboard/summary'), api.get('/settings')])
      .then(([summaryRes, settingsRes]) => {
        setData(summaryRes.data);
        setSymbol(settingsRes.data.currencySymbol || '$');
      })
      .finally(() => setLoading(false));
    api.get('/dashboard/low-stock').then((res) => setLowStock(res.data)).catch(() => {});
  }, []);


  if (loading || !data) {
    return <PageShell title="Dashboard"><Loading /></PageShell>;
  }

  const money = (n) => formatMoney(n, symbol);
  const week = lastSevenDays(data.weekSales);
  const topQty = Math.max(...data.topProducts.map((p) => p.quantitySold), 1);

  return (
    <PageShell
      title={`Welcome back, ${user?.name?.split(' ')[0] || ''}`}
      subtitle="Here's how your store is doing today."
      actions={<Link to="/pos" className="btn btn-primary"><ShoppingCart size={17} /> New sale</Link>}
    >
      <StatGrid>
        <StatCard featured label="Today's revenue" value={money(data.todayRevenue)} sub={`${plural(data.todaySales, 'sale')} today`} icon={Banknote} />
        <StatCard label="This month" value={money(data.monthRevenue)} sub={plural(data.monthSales, 'sale')} icon={TrendingUp} tone="good" />
        <StatCard label="Products" value={data.totalProducts} sub={`${data.lowStockCount} low on stock`} icon={Package} tone="violet" />
        <StatCard label="Customers" value={data.totalCustomers} sub="Registered" icon={Users} tone="info" />
      </StatGrid>

      <div className="dash-grid">
        <section className="card panel">
          <div className="panel-head"><h2>Revenue, last 7 days</h2><span className="head-figure">{money(week.reduce((sum, d) => sum + d.value, 0))}</span></div>
          {data.weekSales.length === 0 ? (
            <EmptyState compact icon={TrendingUp} title="No sales this week yet">Ring up a sale and it will show here.</EmptyState>
          ) : (
            <ColumnChart highlightLast data={week} formatValue={money} symbol={symbol} caption="Revenue for each of the last 7 days" />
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
                      <span className="num"><b className={p.stock <= 0 ? 'text-bad' : ''}>{p.stock}</b> <span className="subtle">of {p.reorderLevel}</span></span>
                    </div>
                    <span className="meter warn"><i style={{ width: `${Math.min(100, (p.stock / Math.max(p.reorderLevel, 1)) * 100)}%` }} /></span>
                  </li>
                ))}
              </ul>
              {canManage && (
                <Link to="/purchases?reorder=1" className="btn btn-block"><ClipboardList size={17} /> Create purchase order</Link>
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
                  {data.recentSales.slice(0, 5).map((s) => (
                    <tr key={s._id}>
                      <td className="cell-main"><Link to={`/invoices/${s._id}`} className="link">{s.invoiceNumber}</Link></td>
                      <td data-label="Customer"><span className="customer"><Avatar small name={s.customerName} />{s.customerName}</span></td>
                      <td className="cell-status"><PaymentBadge sale={s} /></td>
                      <td className="num strong" data-label="Total">{money(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card panel">
          <div className="panel-head"><h2>Best sellers</h2></div>
          {data.topProducts.length === 0 ? (
            <EmptyState compact icon={Package} title="No sales recorded yet" />
          ) : (
            <ul className="stock-list rank-list">
              {data.topProducts.map((p, i) => (
                <li key={p._id}>
                  <span className="rank" aria-hidden="true">{i + 1}</span>
                  <div>
                    <div>
                      <span className="strong truncate">{p._id}</span>
                      <span className="num nowrap"><b>{p.quantitySold} sold</b> <span className="subtle">{money(p.revenue)}</span></span>
                    </div>
                    <span className="meter"><i style={{ width: `${(p.quantitySold / topQty) * 100}%` }} /></span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PageShell>
  );
}
