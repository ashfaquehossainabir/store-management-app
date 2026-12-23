import { useState } from 'react';
import { createPortal } from 'react-dom';
import JsBarcode from 'jsbarcode';
import { Printer } from 'lucide-react';
import Modal from './Modal';
import { useSettings } from '../hooks/useSettings';

function BarcodeSvg({ value }) {
  const draw = (node) => {
    if (!node) return;
    try {
      JsBarcode(node, value, { format: 'CODE128', height: 34, width: 1.4, margin: 0, fontSize: 12, textMargin: 1 });
      // Let the label's CSS size the code instead of fixed pixels.
      node.setAttribute('viewBox', `0 0 ${parseFloat(node.getAttribute('width'))} ${parseFloat(node.getAttribute('height'))}`);
      node.removeAttribute('width');
      node.removeAttribute('height');
    } catch {
      node.replaceChildren(); // codes with characters a barcode can't hold
    }
  };
  return <svg ref={draw} />;
}

function Label({ product, money }) {
  return (
    <div className="label">
      <b>{product.name}</b>
      <BarcodeSvg value={product.barcode || product.sku} />
      <span>{money(product.sellPrice)}</span>
    </div>
  );
}

export default function LabelsModal({ products, onClose }) {
  const { money } = useSettings();
  const [counts, setCounts] = useState(() => (products.length === 1 ? { [products[0]._id]: 12 } : {}));
  const sheet = products.flatMap((p) => Array.from({ length: counts[p._id] || 0 }, (_, i) => ({ key: `${p._id}-${i}`, product: p })));
  const set = (id, value) => setCounts((prev) => ({ ...prev, [id]: Math.max(0, Math.min(200, Math.floor(Number(value)) || 0)) }));

  return (
    <Modal title="Print barcode labels" onClose={onClose} width={560}>
      <div className="stack">
        <div className="label-preview"><Label product={sheet[0]?.product || products[0]} money={money} /></div>
        <ul className="line-list">
          {products.map((p) => (
            <li key={p._id}>
              <div><span className="strong">{p.name}</span><div className="cell-sub">{p.barcode || p.sku}</div></div>
              <input type="number" inputMode="numeric" min="0" max="200" className="qty-input" placeholder="0" aria-label={`Labels for ${p.name}`} value={counts[p._id] || ''} onChange={(e) => set(p._id, e.target.value)} />
            </li>
          ))}
        </ul>
        <p className="field-hint">Prints 3 across on A4 paper. The code is the product's barcode, or its SKU when it has none, and both scan at the till.</p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={sheet.length === 0} onClick={() => window.print()}><Printer size={17} /> Print {sheet.length || ''} label{sheet.length === 1 ? '' : 's'}</button>
        </div>
      </div>
      {createPortal(<div className="print-area label-sheet">{sheet.map(({ key, product }) => <Label key={key} product={product} money={money} />)}</div>, document.body)}
    </Modal>
  );
}
