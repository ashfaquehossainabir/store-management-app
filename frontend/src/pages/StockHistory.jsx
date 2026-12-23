import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, History } from 'lucide-react';
import PageShell from '../components/PageShell';
import { Badge, EmptyState, Loading, Pagination } from '../components/ui';
import api from '../api/axios';

export default function StockHistory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  useEffect(() => {
    setLoading(true);
    api
      .get('/stock-adjustments', { params: { type: type || undefined, page, limit: 20 } })
      .then((res) => {
        setItems(res.data.items);
        setPages(res.data.pages || 1);
      })
      .finally(() => setLoading(false));
  }, [type, page]);

  useEffect(() => setPage(1), [type]);

  return (
    <PageShell
      title="Stock History"
      subtitle="Every manual stock adjustment, with who made it and why."
      actions={<Link to="/products" className="btn"><ArrowLeft size={17} /> Back to products</Link>}
    >
      <div className="toolbar">
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type of adjustment">
          <option value="">All adjustments</option>
          <option value="increase">Increases</option>
          <option value="decrease">Decreases</option>
        </select>
      </div>

      {loading && items.length === 0 ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={History} title="No stock adjustments yet">Adjust a product's stock and the change is recorded here.</EmptyState>
      ) : (
        <>
          <div className={`table-wrap${loading ? ' is-refreshing' : ''}`}>
            <table className="data-table">
              <thead><tr><th>Product</th><th>Change</th><th>Stock</th><th>Reason</th><th>By</th><th className="num">Date</th></tr></thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a._id}>
                    <td className="cell-main">{a.productName}<div className="cell-sub">{a.sku}</div></td>
                    <td className="cell-status"><Badge tone={a.type === 'increase' ? 'good' : 'bad'}>{a.quantityChange > 0 ? '+' : ''}{a.quantityChange}</Badge></td>
                    <td className="mono nowrap" data-label="Stock"><span>{a.previousStock} <span className="subtle">to</span> {a.newStock}</span></td>
                    <td className={`muted cell-clip${a.reason ? '' : ' is-empty'}`} data-label="Reason">{a.reason || 'Not given'}</td>
                    <td className="muted" data-label="By">{a.adjustedByName}</td>
                    <td className="num muted" data-label="Date">{new Date(a.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}
    </PageShell>
  );
}
