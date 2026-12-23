import { lazy, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';

// Each screen loads when it is first opened, which keeps the first load small.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Products = lazy(() => import('./pages/Products'));
const StockHistory = lazy(() => import('./pages/StockHistory'));
const Categories = lazy(() => import('./pages/Categories'));
const Customers = lazy(() => import('./pages/Customers'));
const Suppliers = lazy(() => import('./pages/Suppliers'));
const Purchases = lazy(() => import('./pages/Purchases'));
const POS = lazy(() => import('./pages/POS'));
const Invoices = lazy(() => import('./pages/Invoices'));
const InvoiceDetail = lazy(() => import('./pages/InvoiceDetail'));
const Reports = lazy(() => import('./pages/Reports'));
const ActivityLog = lazy(() => import('./pages/ActivityLog'));
const Users = lazy(() => import('./pages/Users'));
const Settings = lazy(() => import('./pages/Settings'));
const CustomerDetail = lazy(() => import('./pages/CustomerDetail'));
const Register = lazy(() => import('./pages/Register'));
const Expenses = lazy(() => import('./pages/Expenses'));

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
        <Route path="/customers/:id" element={<CustomerDetail />} />
        <Route path="/register" element={<Register />} />
        <Route path="/expenses" element={<ProtectedRoute allowedRoles={MANAGERS}><Expenses /></ProtectedRoute>} />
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
