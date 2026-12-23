import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatMoney } from '../utils/currency';

let cached = null;
let request = null;

/** Store settings, fetched once and shared by every screen that asks. */
export function useSettings() {
  const [settings, setSettings] = useState(cached || {});

  useEffect(() => {
    let live = true;
    if (!cached) {
      request = request || api.get('/settings').finally(() => { request = null; });
      request.then((res) => { cached = res.data; if (live) setSettings(res.data); }).catch(() => {});
    }
    const onSaved = (e) => { cached = e.detail; setSettings(e.detail); };
    window.addEventListener('sf-settings-saved', onSaved);
    return () => { live = false; window.removeEventListener('sf-settings-saved', onSaved); };
  }, []);

  const symbol = settings.currencySymbol || '$';
  return { settings, symbol, money: (n) => formatMoney(n, symbol) };
}
