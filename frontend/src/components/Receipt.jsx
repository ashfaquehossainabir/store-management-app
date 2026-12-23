import { createPortal } from 'react-dom';
import { formatMoney } from '../utils/currency';

/** Till receipt that only exists on paper: window.print() outputs this and nothing else. */
export default function Receipt({ sale, store }) {
  const money = (n) => formatMoney(n, store?.currencySymbol || '$');
  const change = sale.amountPaid - sale.total;
  return createPortal(
    <div className="print-area receipt">
      <div className="receipt-store-name">{store?.storeName || 'Store'}</div>
      {store?.address && <div className="receipt-line">{store.address}</div>}
      {store?.phone && <div className="receipt-line">{store.phone}</div>}
      <div className="receipt-divider" />
      <div className="receipt-line">{sale.invoiceNumber}</div>
      <div className="receipt-line">{new Date(sale.createdAt).toLocaleString()}</div>
      <div className="receipt-line">Cashier: {sale.cashierName}</div>
      {sale.customerName && sale.customerName !== 'Walk-in Customer' && <div className="receipt-line">Customer: {sale.customerName}</div>}
      <div className="receipt-divider" />
      {sale.items.map((it, i) => (
        <div className="receipt-item" key={i}>
          <div className="receipt-item-name">{it.name} × {it.quantity}</div>
          <div>{money(it.total)}</div>
        </div>
      ))}
      <div className="receipt-divider" />
      <div className="receipt-item"><span>Subtotal</span><span>{money(sale.subtotal)}</span></div>
      {sale.discount > 0 && <div className="receipt-item"><span>Discount</span><span>-{money(sale.discount)}</span></div>}
      {sale.tax > 0 && <div className="receipt-item"><span>Tax</span><span>{money(sale.tax)}</span></div>}
      <div className="receipt-item receipt-total"><span>Total</span><span>{money(sale.total)}</span></div>
      <div className="receipt-item"><span>Paid</span><span>{money(sale.amountPaid)}</span></div>
      {change > 0.004 && <div className="receipt-item"><span>Change</span><span>{money(change)}</span></div>}
      {sale.dueAmount > 0 && <div className="receipt-item"><span>Due</span><span>{money(sale.dueAmount)}</span></div>}
      <div className="receipt-divider" />
      <div className="receipt-line">{store?.receiptFooter || 'Thank you for your purchase!'}</div>
    </div>,
    document.body
  );
}
