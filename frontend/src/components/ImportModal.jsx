import { useRef, useState } from 'react';
import { FileDown, FileUp } from 'lucide-react';
import Modal from './Modal';
import { Alert } from './ui';
import api from '../api/axios';
import { exportToCSV, parseCSV } from '../utils/csv';

// Same column names the product export uses, so an exported file can be edited and brought back in.
const COLUMNS = { name: 'name', sku: 'sku', barcode: 'barcode', category: 'category', unit: 'unit', 'cost price': 'costPrice', 'sell price': 'sellPrice', stock: 'stock', 'reorder level': 'reorderLevel', description: 'description' };
const EXAMPLE = { Name: 'Green Tea 50 bags', SKU: 'BEV-010', Barcode: '', Category: 'Beverages', Unit: 'box', 'Cost Price': 2.1, 'Sell Price': 3.5, Stock: 40, 'Reorder Level': 10 };

export default function ImportModal({ onClose, onImported }) {
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const read = async (picked) => {
    if (!picked) return;
    setError('');
    setFile(null);
    const [head = [], ...body] = parseCSV(await picked.text());
    const keys = head.map((h) => COLUMNS[h.trim().toLowerCase()]);
    if (!keys.includes('sku')) { setError('This file has no SKU column. Start from the template, or from an exported products file.'); return; }
    const rows = body.map((cells) => Object.fromEntries(keys.map((k, i) => [k, cells[i]]).filter(([k]) => k)));
    if (rows.length === 0) { setError('The file has column names but no products.'); return; }
    setFile({ name: picked.name, rows });
  };

  const run = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/products/import', { rows: file.rows });
      setResult(res.data);
      onImported();
    } catch (err) {
      setError(err.response?.data?.message || 'The import did not finish');
    } finally { setBusy(false); }
  };

  return (
    <Modal title="Import products" onClose={onClose} width={520}>
      {result ? (
        <div className="stack">
          <Alert tone="good">{result.created} added and {result.updated} updated.</Alert>
          {result.errors.length > 0 && (
            <div>
              <h3 className="section-label">{result.errors.length} row{result.errors.length === 1 ? '' : 's'} skipped</h3>
              <ul className="line-list">{result.errors.slice(0, 20).map((e) => <li key={e.row}><div>Row {e.row}</div><span className="text-bad">{e.message}</span></li>)}</ul>
            </div>
          )}
          <div className="modal-actions"><button type="button" className="btn btn-primary" onClick={onClose}>Done</button></div>
        </div>
      ) : (
        <div className="stack">
          <p className="modal-text">Add many products at once from a spreadsheet saved as CSV. A row whose SKU you already have updates that product.</p>
          <button type="button" className="dropzone" onClick={() => input.current.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); read(e.dataTransfer.files[0]); }}>
            <FileUp size={24} strokeWidth={1.6} />
            {file ? <><b>{file.name}</b><span className="muted">{file.rows.length} product{file.rows.length === 1 ? '' : 's'} ready to import</span></> : <><b>Choose a CSV file</b><span className="muted">or drop it here</span></>}
          </button>
          <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={(e) => { read(e.target.files[0]); e.target.value = ''; }} />
          <button type="button" className="link-btn" onClick={() => exportToCSV('products-template.csv', [EXAMPLE])}><FileDown size={16} /> Download a template</button>
          <Alert>{error}</Alert>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={run} disabled={!file || busy}>{busy ? 'Importing…' : 'Import products'}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
