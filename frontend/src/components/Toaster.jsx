import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, CircleAlert } from 'lucide-react';

let nextId = 1;

/** Short confirmation that appears over any screen. tone: "good" (default) or "bad". */
export function toast(message, tone = 'good') {
  window.dispatchEvent(new CustomEvent('sf-toast', { detail: { id: nextId++, message, tone } }));
}

export default function Toaster() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const onToast = (e) => {
      setItems((prev) => [...prev.slice(-2), e.detail]);
      setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== e.detail.id)), 3500);
    };
    window.addEventListener('sf-toast', onToast);
    return () => window.removeEventListener('sf-toast', onToast);
  }, []);

  return createPortal(
    <div className="toasts" role="status">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          {t.tone === 'bad' ? <CircleAlert size={18} /> : <CheckCircle2 size={18} />}
          {t.message}
        </div>
      ))}
    </div>,
    document.body
  );
}
