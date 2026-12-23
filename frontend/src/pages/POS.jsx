import { useEffect, useRef, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, Plus, Minus, Trash2, ShoppingCart, X, UserPlus, PackageSearch, PauseCircle, PlayCircle, Printer, CheckCircle2,
} from 'lucide-react';
import { PageHeader } from '../components/PageShell';
import Modal from '../components/Modal';
import Receipt from '../components/Receipt';
import Thumb from '../components/Thumb';
import { toast } from '../components/Toaster';
import { Alert, EmptyState, Field, FormActions, IconButton, Loading } from '../components/ui';
import api from '../api/axios';
import { useDebounce } from '../hooks/useDebounce';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../hooks/useSettings';
import { round2 } from '../utils/currency';
import { PAYMENT_METHODS } from '../utils/payments';
import { toneOf } from '../utils/tone';

/** Round amounts a customer is likely to hand over, just above the total. */
function quickCash(total) {
  if (total <= 0) return [];
  const amounts = [5, 10, 20, 50, 100, 500, 1000].map((note) => Math.ceil(total / note) * note).filter((n) => n > total + 0.004);
  return [...new Set(amounts)].sort((a, b) => a - b).slice(0, 3);
}

export default function POS() {
  const { user } = useAuth();
  const { money, symbol, settings } = useSettings();
  const taxRate = settings.taxRate || 0;
  const cartKey = `sf-cart-${user?._id}`;
  const searchBox = useRef(null);
  const wide = useMediaQuery('(min-width: 1000px)');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [categoryFilter, setCategoryFilter] = useState('');
  // The cart survives a refresh or a look at another screen in the middle of a sale.
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(cartKey)) || [];
    } catch {
      return [];
    }
  });

  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '' });

  const [discount, setDiscount] = useState(0);
  const [discountType, setDiscountType] = useState('flat');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [done, setDone] = useState(null);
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
    api.get('/categories').then((res) => setCategories(res.data)).catch(() => {});
    api.get('/customers').then((res) => setCustomers(res.data)).catch(() => {});
    loadParkedSales();
  }, []);

  useEffect(() => sessionStorage.setItem(cartKey, JSON.stringify(cart)), [cart, cartKey]);

  const loadParkedSales = () => {
    api.get('/parked-sales').then((res) => setParkedSales(res.data)).catch(() => {});
  };

  const loadProducts = () => {
    setLoading(true);
    api
      .get('/products', { params: { search: debouncedSearch, category: categoryFilter, sort: 'name', limit: 60 } })
      .then((res) => setProducts(res.data.items))
      .catch(() => setError('Could not load products. Check your connection.'))
      .finally(() => setLoading(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(loadProducts, [debouncedSearch, categoryFilter]);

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

  const handleSearchKeyDown = async (e) => {
    if (e.key !== 'Enter') return;
    const code = search.trim();
    if (!code) return;
    e.preventDefault();
    // A scanner types the code and presses Enter faster than the product list can refresh,
    // so the code is looked up directly.
    try {
      const { data } = await api.get(`/products/code/${encodeURIComponent(code)}`);
      if (data.stock <= 0) flashScanMsg(`${data.name} is out of stock`);
      else {
        addToCart(data);
        flashScanMsg(`Added ${data.name}`);
      }
      setSearch('');
    } catch {
      // Not a code. If the search narrowed the list to one product, add that one.
      if (search === debouncedSearch && products.length === 1 && products[0].stock > 0) {
        addToCart(products[0]);
        flashScanMsg(`Added ${products[0].name}`);
        setSearch('');
      } else if (/^\d{6,}$/.test(code)) {
        flashScanMsg(`No product has the code ${code}`);
        setSearch('');
      }
    }
  };

  const subtotal = useMemo(() => round2(cart.reduce((sum, l) => sum + round2(l.price * l.quantity), 0)), [cart]);
  const discountAmount = Math.min(subtotal, round2(discountType === 'percent' ? (subtotal * Number(discount || 0)) / 100 : discount || 0));
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = round2((taxable * Number(taxRate || 0)) / 100);
  const total = Math.max(0, round2(taxable + taxAmount));
  // Left empty, the amount means "paid in full", or nothing yet when the sale is on credit.
  const paid = amountPaid === '' ? (paymentMethod === 'due' ? 0 : total) : Number(amountPaid) || 0;

  const resetCheckoutFields = () => {
    setCart([]);
    setDiscount(0);
    setAmountPaid('');
    setCustomerId('');
    setPaymentMethod('cash');
    setNote('');
    setShowNote(false);
  };

  const checkout = async () => {
    if (cart.length === 0 || checkoutBusy) return;
    setCheckoutBusy(true);
    setError('');
    try {
      const res = await api.post('/sales', {
        customer: customerId || undefined,
        items: cart.map((l) => ({ product: l.product, name: l.name, price: l.price, quantity: l.quantity })),
        discount: Number(discount) || 0,
        discountType,
        taxRate,
        amountPaid: paid,
        paymentMethod,
        notes: note,
      });
      resetCheckoutFields();
      setShowCartMobile(false);
      setDone(res.data);
      loadProducts();
      window.dispatchEvent(new Event('sf-register-changed'));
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
      toast('Sale put on hold');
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

  const cartCount = cart.reduce((sum, l) => sum + l.quantity, 0);
  const difference = paid - total;

  const modalOpen = showParkModal || showNewCustomer || showHeldModal || Boolean(done);
  const shortcuts = useRef({});
  shortcuts.current = { F2: () => searchBox.current?.focus(), F4: openParkModal, F9: checkout };
  useEffect(() => {
    if (modalOpen) return undefined;
    const onKey = (e) => {
      const run = shortcuts.current[e.key];
      if (!run || document.querySelector('.modal-overlay')) return;
      e.preventDefault();
      run();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  const cartPanel = (
    <aside className="cart" aria-label="Current sale">
      <div className="cart-head">
        <h2>Current sale{cartCount > 0 && <span className="cart-count">{cartCount}</span>}</h2>
        <div className="row-actions">
          <button className="btn btn-sm" onClick={openParkModal} disabled={cart.length === 0} title="F4"><PauseCircle size={16} /> Hold</button>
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
            <input type="number" inputMode="decimal" min="0" step="0.01" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder={paid.toFixed(2)} />
          </Field>
        </div>

        <div className="pay-methods" role="group" aria-label="Payment method">
          {PAYMENT_METHODS.map(({ value, label, Icon }) => (
            <button key={value} type="button" aria-pressed={paymentMethod === value} onClick={() => setPaymentMethod(value)}><Icon size={18} strokeWidth={1.8} />{label}</button>
          ))}
        </div>

        {paymentMethod === 'cash' && cart.length > 0 && (
          <div className="quick-cash" role="group" aria-label="Cash received">
            <button type="button" aria-pressed={amountPaid === ''} onClick={() => setAmountPaid('')}>Exact</button>
            {quickCash(total).map((n) => <button key={n} type="button" aria-pressed={Number(amountPaid) === n} onClick={() => setAmountPaid(String(n))}>{symbol}{n.toLocaleString()}</button>)}
          </div>
        )}
        {showNote ? (
          <input className="cart-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note on the invoice" aria-label="Note on the invoice" autoFocus />
        ) : (
          cart.length > 0 && <button type="button" className="link-btn cart-note" onClick={() => setShowNote(true)}><Plus size={15} /> Add a note</button>
        )}

        <dl className="cart-totals">
          <div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
          {discountAmount > 0 && <div><dt>Discount</dt><dd>-{money(discountAmount)}</dd></div>}
          {taxAmount > 0 && <div><dt>Tax ({taxRate}%)</dt><dd>{money(taxAmount)}</dd></div>}
        </dl>
      </div>

      <div className="cart-checkout">
        {cart.length > 0 && Math.abs(difference) > 0.004 && (
          <div className={`cart-balance ${difference > 0 ? 'text-good' : 'text-bad'}`}><span>{difference > 0 ? 'Change to give' : 'Left to pay'}</span><span className="mono">{money(Math.abs(difference))}</span></div>
        )}
        {cart.length > 0 && difference < -0.004 && !customerId && <p className="cart-hint text-warn">Choose a customer above so you know who owes this.</p>}
        {!showParkModal && !showNewCustomer && <Alert>{error}</Alert>}
        <button className="btn btn-primary btn-lg btn-block" disabled={cart.length === 0 || checkoutBusy} onClick={checkout} title="F9">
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
              ref={searchBox}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search products or scan barcode…"
              aria-label="Search products or scan barcode"
              autoFocus={wide}
            />
            {wide && <span className="key-hints" aria-hidden="true"><kbd>F2</kbd> search <kbd>F4</kbd> hold <kbd>F9</kbd> charge</span>}
            {scanMsg && <div className="scan-msg" role="status">{scanMsg}</div>}
          </div>
          <div className="chips" role="group" aria-label="Category">
            <button type="button" aria-pressed={categoryFilter === ''} onClick={() => setCategoryFilter('')}>All</button>
            {categories.map((c) => (
              <button key={c._id} type="button" aria-pressed={categoryFilter === c._id} onClick={() => setCategoryFilter(c._id)}><i className={`swatch ${toneOf(c)}`} />{c.name}</button>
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
                    <Thumb product={p} className="cover" />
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

      {done && (
        <Modal title={done.invoiceNumber} onClose={() => setDone(null)} width={400}>
          <div className="sale-done">
            <CheckCircle2 size={44} strokeWidth={1.6} />
            {done.amountPaid - done.total > 0.004 ? (
              <><span>Change to give</span><strong className="mono">{money(done.amountPaid - done.total)}</strong></>
            ) : (
              <><span>{done.dueAmount > 0 ? 'Sale saved, still to pay' : 'Paid in full'}</span><strong className="mono">{money(done.dueAmount > 0 ? done.dueAmount : done.total)}</strong></>
            )}
            <p className="muted">{done.customerName}, total {money(done.total)}</p>
          </div>
          <div className="modal-actions sale-done-actions">
            <button type="button" className="btn btn-primary btn-lg" autoFocus onClick={() => setDone(null)}>New sale</button>
            <button type="button" className="btn" onClick={() => window.print()}><Printer size={17} /> Print receipt</button>
            <Link className="btn" to={`/invoices/${done._id}`}>View invoice</Link>
          </div>
          <Receipt sale={done} store={settings} />
        </Modal>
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
