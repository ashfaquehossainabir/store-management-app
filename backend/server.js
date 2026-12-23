require('dotenv').config();
const express = require('express');
require('express-async-errors'); // a failing async route answers with an error instead of stopping the server
const cors = require('cors');
const connectDB = require('./config/db');

const Category = require('./models/Category');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const categoryRoutes = require('./routes/categories');
const productRoutes = require('./routes/products');
const customerRoutes = require('./routes/customers');
const supplierRoutes = require('./routes/suppliers');
const saleRoutes = require('./routes/sales');
const purchaseRoutes = require('./routes/purchases');
const dashboardRoutes = require('./routes/dashboard');
const settingsRoutes = require('./routes/settings');
const stockAdjustmentRoutes = require('./routes/stock-adjustments');
const reportRoutes = require('./routes/reports');
const activityLogRoutes = require('./routes/activity-log');
const parkedSalesRoutes = require('./routes/parked-sales');
const shiftRoutes = require('./routes/shifts');
const expenseRoutes = require('./routes/expenses');
const searchRoutes = require('./routes/search');
const notificationRoutes = require('./routes/notifications');
const backupRoutes = require('./routes/backup');

const app = express();
connectDB()
  .then(() => Category.fillColors())
  .catch((err) => console.error('Could not set category colours:', err.message));

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((o) => o.trim());
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '3mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/sales', saleRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/stock-adjustments', stockAdjustmentRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/activity-log', activityLogRoutes);
app.use('/api/parked-sales', parkedSalesRoutes);
app.use('/api/shifts', shiftRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/backup', backupRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, req, res, next) => {
  if (err.name === 'CastError') return res.status(400).json({ message: 'That link or value is not valid' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'That file is too large' });
  console.error(err);
  return res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Store Management API running on port ${PORT}`));
