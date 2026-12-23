import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Plus, Minus, Trash2, ShoppingCart, X, UserPlus, PackageSearch, PauseCircle, PlayCircle,
  Banknote, CreditCard, Smartphone, Landmark, Clock,
} from 'lucide-react';
import { PageHeader } from '../components/PageShell';
import Modal from '../components/Modal';
import { Alert, EmptyState, Field, FormActions, IconButton, Loading } from '../components/ui';
import api from '../api/axios';
import { useDebounce } from '../hooks/useDebounce';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { formatMoney } from '../utils/currency';
import { initials } from '../utils/initials';

const PAYMENT_METHODS = [
  ['cash', 'Cash', Banknote],
  ['card', 'Card', CreditCard],
  ['mobile-banking', 'Mobile', Smartphone],
  ['bank-transfer', 'Bank', Landmark],
  ['due', 'Due', Clock],
];
const TONES = ['good', 'info', 'warn', 'violet', 'bad'];

export default function POS() {
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 1000px)');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [cart, setCart] = useState([]);
  const [symbol, setSymbol] = useState('$');
  const [taxRate, setTaxRate] = useState(0);

  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '' });

  const [discount, setDiscount] = useState(0);
  const [discountType, setDiscountType] = useState('flat');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [error, setError] = useState('');
  const [showCartMobile, setShowCartMobile] = useState(false);
  const [scanMsg, setScanMsg] = useState('');

  const [parkedSales, setParkedSales] = useState([]);
  const [showParkModal, setShowParkModal] = useState(false);
  const [parkLabel, setParkLabel] = useState('');
  const [showHeldModal, setShowHeldModal] = useState(false);
  const [parkBusy, setParkBusy] = useState(false);

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data));
    api.get('/customers').then((res) => setCustomers(res.data));
    api.get('/settings').then((res) => {
      setSymbol(res.data.currencySymbol || '$');
      setTaxRate(res.data.taxRate || 0);
    });
    loadParkedSales();
  }, []);

  const loadParkedSales = () => {
    api.get('/parked-sales').then((res) => setParkedSales(res.data));
  };

  useEffect(() => {
    setLoading(true);
    api
      .get('/products', { params: { search: debouncedSearch, category: categoryFilter, limit: 40 } })
      .then((res) => setProducts(res.data.items))
      .finally(() => setLoading(false));
  }, [debouncedSearch, categoryFilter]);

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((l) => l.product === product._id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((l) => (l.product === product._id ? { ...l, quantity: l.quantity + 1 } : l));
      }
      if (product.stock <= 0) return prev;
      return [...prev, { product: product._id, name: product.name, sku: product.sku, price: product.sellPrice, quantity: 1, maxStock: product.stock }];
    });
  };

  const updateQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((l) => (l.product === productId ? { ...l, quantity: Math.max(0, Math.min(l.maxStock, l.quantity + delta)) } : l))
        .filter((l) => l.quantity > 0)
    );
  };

  const removeLine = (productId) => setCart((prev) => prev.filter((l) => l.product !== productId));

  const flashScanMsg = (msg) => {
    setScanMsg(msg);
    setTimeout(() => setScanMsg((m) => (m === msg ? '' : m)), 1600);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    const code = search.trim();
    if (!code) return;
    // A hardware barcode scanner types the code and sends Enter — try an exact barcode
    // match first (against the products currently loaded for this search) so the item
    // is added straight to the cart instead of just filtering the grid.
    const exact = products.find((p) => p.barcode && p.barcode === code);
    if (exact) {
      e.preventDefault();
      if (exact.stock <= 0) {
        flashScanMsg(`${exact.name} is out of stock`);
      } else {
        addToCart(exact);
        flashScanMsg(`Added ${exact.name}`);
      }
      setSearch('');
    }
  };

  const subtotal = useMemo(() => cart.reduce((sum, l) => sum + l.price * l.quantity, 0), [cart]);
  const discountAmount = discountType === 'percent' ? (subtotal * Number(discount || 0)) / 100 : Number(discount || 0);
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = (taxable * Number(taxRate || 0)) / 100;
  const total = Math.max(0, taxable + taxAmount);

  const resetCheckoutFields = () => {
    setCart([]);
    setDiscount(0);
    setAmountPaid('');
    setCustomerId('');
  };

  const checkout = async () => {
    if (cart.length === 0) return;
    setCheckoutBusy(true);
    setError('');
    try {
      const res = await api.post('/sales', {
        customer: customerId || undefined,
        items: cart.map((l) => ({ product: l.product, name: l.name, price: l.price, quantity: l.quantity })),
        discount: Number(discount) || 0,
        discountType,
        taxRate,
        amountPaid: amountPaid === '' ? total : Number(amountPaid),
        paymentMethod,
      });
      resetCheckoutFields();
      navigate(`/invoices/${res.data._id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Checkout failed');
    } finally {
      setCheckoutBusy(false);
    }
  };

  const openParkModal = () => {
    if (cart.length === 0) return;
    setParkLabel('');
    setError('');
    setShowParkModal(true);
  };

  const submitPark = async (e) => {
    e.preventDefault();
    setParkBusy(true);
    setError('');
    try {
      const customer = customers.find((c) => c._id === customerId);
      await api.post('/parked-sales', {
        label: parkLabel,
        items: cart.map((l) => ({ product: l.product, name: l.name, sku: l.sku, price: l.price, quantity: l.quantity })),
        customer: customerId || undefined,
        customerName: customer?.name || '',
      });
      resetCheckoutFields();
      setShowParkModal(false);
      setShowCartMobile(false);
      loadParkedSales();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not park this sale');
    } finally {
      setParkBusy(false);
    }
  };

  const resumeParked = async (parked) => {
    setParkBusy(true);
    try {
      const fresh = await Promise.all(
        parked.items.map(async (item) => {
          if (!item.product) return { ...item, maxStock: item.quantity };
          try {
            const res = await api.get(`/products/${item.product}`);
            return { product: item.product, name: item.name, sku: item.sku, price: item.price, quantity: Math.min(item.quantity, Math.max(res.data.stock, 0)) || item.quantity, maxStock: res.data.stock };
          } catch {
            return { product: item.product, name: item.name, sku: item.sku, price: item.price, quantity: item.quantity, maxStock: item.quantity };
          }
        })
      );
      setCart(fresh.filter((l) => l.quantity > 0));
      setCustomerId(parked.customer || '');
      await api.delete(`/parked-sales/${parked._id}`);
      loadParkedSales();
      setShowHeldModal(false);
    } finally {
      setParkBusy(false);
    }
  };

  const deleteParked = async (id) => {
    await api.delete(`/parked-sales/${id}`);
    loadParkedSales();
  };

  const createCustomer = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/customers', newCustomer);
      setCustomers((prev) => [res.data, ...prev]);
      setCustomerId(res.data._id);
      setShowNewCustomer(false);
      setNewCustomer({ name: '', phone: '' });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add customer');
    }
  };

  const money = (n) => formatMoney(n, symbol);
  const cartCount = cart.reduce((sum, l) => sum + l.quantity, 0);
  const paid = amountPaid === '' ? total : Number(amountPaid) || 0;
  const difference = paid - total;
  const toneOf = (p) => TONES[Math.max(0, categories.findIndex((c) => c._id === p.category?._id)) % TONES.length];

  const cartPanel = (
    <aside className="cart" aria-label="Current sale">
      <div className="cart-head">
        <h2>Current sale{cartCount > 0 && <span className="cart-count">{cartCount}</span>}</h2>
        <div className="row-actions">
          <button className="btn btn-sm" onClick={openParkModal} disabled={cart.length === 0}><PauseCircle size={16} /> Hold</button>
          {!wide && <IconButton label="Close cart" icon={X} size={20} onClick={() => setShowCartMobile(false)} />}
        </div>
      </div>

      <div className="cart-customer">
        <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} aria-label="Customer">
          <option value="">Walk-in customer</option>
          {customers.map((c) => <option key={c._id} value={c._id}>{c.name}{c.phone ? ` (${c.phone})` : ''}</option>)}
        </select>
        <IconButton label="Add new customer" icon={UserPlus} className="outlined" onClick={() => { setError(''); setShowNewCustomer(true); }} />
      </div>

      <div className="cart-items">
        {cart.length === 0 ? (
          <EmptyState compact icon={ShoppingCart} title="No items yet">Tap a product or scan its barcode.</EmptyState>
        ) : (
          cart.map((l) => (
            <div className="cart-line" key={l.product}>
              <div className="cart-line-name">{l.name}<div className="cell-sub">{money(l.price)} each</div></div>
              <div className="cart-line-total mono">{money(l.price * l.quantity)}</div>
              <div className="stepper">
                <button type="button" onClick={() => updateQty(l.product, -1)} aria-label={`One less ${l.name}`}><Minus size={15} /></button>
                <span className="mono">{l.quantity}</span>
                <button type="button" onClick={() => updateQty(l.product, 1)} disabled={l.quantity >= l.maxStock} aria-label={`One more ${l.name}`}><Plus size={15} /></button>
              </div>
              <IconButton label={`Remove ${l.name}`} icon={Trash2} className="danger" size={16} onClick={() => removeLine(l.product)} />
            </div>
          ))
        )}
      </div>

      <div className="cart-pay">
        <div className="cart-fields">
          <div className="field">
            <label className="field-label" htmlFor="discount">Discount</label>
            <span className="joined">
              <input id="discount" type="number" inputMode="decimal" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
              <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} aria-label="Discount type">
                <option value="flat">{symbol}</option>
                <option value="percent">%</option>
              </select>
            </span>
          </div>
          <Field label="Amount paid">
            <input type="number" inputMode="decimal" min="0" step="0.01" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder={total.toFixed(2)} />
          </Field>
        </div>

        <div className="pay-methods" role="group" aria-label="Payment method">
          {PAYMENT_METHODS.map(([value, label, Icon]) => (
            <button key={value} type="button" aria-pressed={paymentMethod === value} onClick={() => setPaymentMethod(value)}><Icon size={18} strokeWidth={1.8} />{label}</button>
          ))}
        </div>

        <dl className="cart-totals">
          <div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
          {discountAmount > 0 && <div><dt>Discount</dt><dd>-{money(discountAmount)}</dd></div>}
          {taxAmount > 0 && <div><dt>Tax ({taxRate}%)</dt><dd>{money(taxAmount)}</dd></div>}
          {cart.length > 0 && difference > 0.004 && <div className="text-good strong"><dt>Change to give</dt><dd>{money(difference)}</dd></div>}
          {cart.length > 0 && difference < -0.004 && <div className="text-bad strong"><dt>Left to pay</dt><dd>{money(-difference)}</dd></div>}
        </dl>
      </div>

      <div className="cart-checkout">
        {!showParkModal && !showNewCustomer && <Alert>{error}</Alert>}
        <button className="btn btn-primary btn-lg btn-block" disabled={cart.length === 0 || checkoutBusy} onClick={checkout}>
          {checkoutBusy ? 'Processing…' : <><span>Charge</span><span className="mono">{money(total)}</span></>}
        </button>
      </div>
    </aside>
  );

  return (
    <div className="pos">
      <main className="page pos-catalog">
        <PageHeader
          title="Point of Sale"
          actions={<button className="btn" onClick={() => setShowHeldModal(true)}><PlayCircle size={17} /> Held sales{parkedSales.length > 0 && <span className="cart-count">{parkedSales.length}</span>}</button>}
        />

        <div className="pos-tools">
          <div className="search">
            <Search size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search products or scan barcode…"
              aria-label="Search products or scan barcode"
              autoFocus={wide}
            />
            {scanMsg && <div className="scan-msg" role="status">{scanMsg}</div>}
          </div>
          <div className="chips" role="group" aria-label="Category">
            <button type="button" aria-pressed={categoryFilter === ''} onClick={() => setCategoryFilter('')}>All</button>
            {categories.map((c) => (
              <button key={c._id} type="button" aria-pressed={categoryFilter === c._id} onClick={() => setCategoryFilter(c._id)}>{c.name}</button>
            ))}
          </div>
        </div>

        {loading && products.length === 0 ? (
          <Loading />
        ) : products.length === 0 ? (
          <EmptyState icon={PackageSearch} title="No products match">Try another search or category.</EmptyState>
        ) : (
          <div className={`pos-grid${loading ? ' is-refreshing' : ''}`}>
            {products.map((p) => {
              const isOut = p.stock <= 0;
              const isLow = !isOut && p.stock <= p.reorderLevel;
              const inCart = cart.find((l) => l.product === p._id)?.quantity || 0;
              return (
                <button key={p._id} type="button" className={`product${inCart > 0 ? ' in-cart' : ''}`} onClick={() => addToCart(p)} disabled={isOut}>
                  <span className="product-top">
                    <span className={`product-tile ${toneOf(p)}`} aria-hidden="true">{initials(p.name)}</span>
                    {inCart > 0 && <span className="cart-count">{inCart}<span className="sr-only"> in cart</span></span>}
                  </span>
                  <span className="product-name">{p.name}</span>
                  <span className="product-foot">
                    <span className="product-price">{money(p.sellPrice)}</span>
                    <span className={isOut ? 'text-bad' : isLow ? 'text-warn' : 'subtle'}>{isOut ? 'Out of stock' : isLow ? `Only ${p.stock}` : `${p.stock} left`}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </main>

      {wide && cartPanel}

      {!wide && !showCartMobile && cart.length > 0 && (
        <button type="button" className="cart-bar" onClick={() => setShowCartMobile(true)}>
          <span className="cart-count">{cartCount}</span>
          <span>View sale</span>
          <span className="mono">{money(total)}</span>
        </button>
      )}

      {!wide && showCartMobile && (
        <div className="cart-overlay" onClick={(e) => e.target === e.currentTarget && setShowCartMobile(false)}>{cartPanel}</div>
      )}

      {showNewCustomer && (
        <Modal title="New customer" onClose={() => setShowNewCustomer(false)} width={400}>
          <form onSubmit={createCustomer} className="stack">
            <Field label="Name"><input value={newCustomer.name} onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })} required autoFocus /></Field>
            <Field label="Phone"><input type="tel" value={newCustomer.phone} onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })} /></Field>
            <Alert>{error}</Alert>
            <FormActions onCancel={() => setShowNewCustomer(false)} label="Add customer" />
          </form>
        </Modal>
      )}

      {showParkModal && (
        <Modal title="Hold this sale" onClose={() => setShowParkModal(false)} width={420}>
          <form onSubmit={submitPark} className="stack">
            <p className="modal-text">Set this cart aside ({cartCount} item{cartCount === 1 ? '' : 's'}, {money(subtotal)}) and pick it up again from Held sales.</p>
            <Field label="Label (optional)"><input value={parkLabel} onChange={(e) => setParkLabel(e.target.value)} placeholder="Table 4, John's order…" autoFocus /></Field>
            <Alert>{error}</Alert>
            <FormActions busy={parkBusy} onCancel={() => setShowParkModal(false)} label="Hold sale" busyLabel="Holding…" />
          </form>
        </Modal>
      )}

      {showHeldModal && (
        <Modal title="Held sales" onClose={() => setShowHeldModal(false)} width={480}>
          {parkedSales.length === 0 ? (
            <EmptyState compact icon={PauseCircle} title="Nothing on hold">Use Hold in the cart to set a sale aside.</EmptyState>
          ) : (
            <ul className="line-list">
              {parkedSales.map((p) => (
                <li key={p._id} className="held">
                  <div>
                    <span className="strong">{p.label || `${p.items.length} item${p.items.length === 1 ? '' : 's'}`}</span>
                    <div className="cell-sub">
                      {p.customerName || 'Walk-in'}, {money(p.items.reduce((s, l) => s + l.price * l.quantity, 0))}. Held by {p.parkedByName} at {new Date(p.createdAt).toLocaleTimeString(undefined, { timeStyle: 'short' })}
                    </div>
                  </div>
                  <div className="row-actions">
                    <button className="btn btn-sm btn-primary" onClick={() => resumeParked(p)} disabled={parkBusy}><PlayCircle size={16} /> Resume</button>
                    <IconButton label="Delete held sale" icon={Trash2} className="danger" onClick={() => deleteParked(p._id)} disabled={parkBusy} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </div>
  );
}
