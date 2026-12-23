import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import StockHistory from './pages/StockHistory';
import Categories from './pages/Categories';
import Customers from './pages/Customers';
import Suppliers from './pages/Suppliers';
import Purchases from './pages/Purchases';
import POS from './pages/POS';
import Invoices from './pages/Invoices';
import InvoiceDetail from './pages/InvoiceDetail';
import Reports from './pages/Reports';
import ActivityLog from './pages/ActivityLog';
import Users from './pages/Users';
import Settings from './pages/Settings';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';

const MANAGERS = ['admin', 'manager'];
const ADMINS = ['admin'];

export default function App() {
  const { loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    const preloader = document.getElementById('app-preloader');
    if (!preloader) return;
    preloader.classList.add('ap-hide');
    const remove = () => preloader.remove();
    preloader.addEventListener('transitionend', remove, { once: true });
    // Fallback in case the transitionend event doesn't fire (e.g. reduced motion).
    setTimeout(remove, 500);
  }, [loading]);

  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/pos" element={<POS />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/stock-history" element={<ProtectedRoute allowedRoles={MANAGERS}><StockHistory /></ProtectedRoute>} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/suppliers" element={<ProtectedRoute allowedRoles={MANAGERS}><Suppliers /></ProtectedRoute>} />
        <Route path="/purchases" element={<ProtectedRoute allowedRoles={MANAGERS}><Purchases /></ProtectedRoute>} />
        <Route path="/invoices" element={<Invoices />} />
        <Route path="/invoices/:id" element={<InvoiceDetail />} />
        <Route path="/reports" element={<ProtectedRoute allowedRoles={MANAGERS}><Reports /></ProtectedRoute>} />
        <Route path="/users" element={<ProtectedRoute allowedRoles={ADMINS}><Users /></ProtectedRoute>} />
        <Route path="/activity-log" element={<ProtectedRoute allowedRoles={ADMINS}><ActivityLog /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute allowedRoles={ADMINS}><Settings /></ProtectedRoute>} />
        <Route path="*" element={<Dashboard />} />
      </Route>
    </Routes>
  );
}
