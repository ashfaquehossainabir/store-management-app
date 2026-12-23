# StoreFlow — Store Management System

A full-stack store / retail management application (POS, inventory, invoicing) built
for any kind of shop — grocery, general store, boutique, electronics, pharmacy, etc.

## Interface
- Styles live in `frontend/src/styles/`. Change colours, fonts and corner radius in
  `tokens.css` and the whole app follows, in both the light and dark theme.
- `layout.css` holds the sidebar and mobile navigation, `components.css` the shared
  parts (buttons, tables, modals, charts) and `pages.css` page-specific layout.
- Shared React parts are in `frontend/src/components/ui.jsx`.

| Screen | Navigation | Lists | Point of Sale |
|---|---|---|---|
| 1180px and up | Top bar and full sidebar, collapsible | Tables | Cart beside products |
| 768 to 1179px | Top bar and icon rail, menu button opens labels | Tables, or two-column cards in portrait | Cart beside products from 1000px, slide-over below |
| Under 768px | Bottom tab bar and drawer | Cards | Full-screen cart |

## Stack
- **Frontend:** React 18 + Vite, React Router, Axios, lucide-react icons
- **Backend:** Node.js + Express, MongoDB + Mongoose, JWT auth, PDFKit (PDF invoices)

## Features
**Selling**
- **Point of Sale:** photo product grid, barcode scanning, cart that survives a refresh, discounts, tax, quick cash
  buttons with change to give, sales on credit, notes, held sales, receipt printing.
  Shortcuts: `F2` search, `F4` hold, `F9` charge
- **Cash Register:** open with a starting float, cash in and out, close with a count that shows short or over.
  Cash sales, refunds and payments are added to the open register automatically
- **Invoices:** search, date and payment filters, record payments, refund, void, PDF download

**Stock**
- **Products:** list or photo grid, photos, expiry dates, barcode label printing, CSV import and export
- **Categories** with colours, **Purchase Orders** with one-click reorder, **Stock History** of every manual change

**People and money**
- **Customers:** a page for each customer with balance, purchases, favourites and payments, and an "Owes money" filter
- **Expenses:** by category, optionally paid from the register, deducted from profit
- **Reports:** profit statement, comparison with the period before, payment methods, stock value, slow products

**Everywhere**
- Search products, customers, invoices and screens with `Ctrl K`
- Alerts for low, out of stock and expiring products, old unpaid invoices and waiting orders
- Dashboard with today by hour, a daily sales goal, trends and best sellers
- Roles (**admin**, **manager**, **cashier**), activity log, one-file data backup (Store Settings)
- Light, dark and automatic theme; "today" follows the store's own time zone

## Project structure
```
store-app/
├── backend/     Express API + MongoDB models
└── frontend/    React (Vite) SPA
```

## Getting started

### 1. Backend
```bash
cd backend
cp .env.example .env      # then edit MONGO_URI / JWT_SECRET
npm install
npm run seed               # optional: seed demo data + a login
npm run dev                 # http://localhost:5000
```
Seeded demo login (if you run `npm run seed`): `admin@store.com` / `admin123`

If you don't seed, the first time you open the app you'll be prompted to create
the initial admin account automatically (no signup screen shown after that).

### 2. Frontend
```bash
cd frontend
cp .env.example .env      # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev                 # http://localhost:5173
```

### 3. Build for production
```bash
cd frontend && npm run build     # outputs to frontend/dist
cd backend  && npm start         # or deploy with pm2 / a process manager
```

## Updating a live store
Deploy `backend` and `frontend` from the same version, backend first. If only the frontend is updated, new screens
get "Route not found" (404) from the old server and the dashboard says "The server needs an update".
To check the server, open `<your API address>/shifts/current`, for example `http://localhost:5000/api/shifts/current`.
A current server says you are not signed in; an old one says "Route not found".

## Notes
- MongoDB must run as a replica set (Atlas always does), because sales use transactions. For a local server, start
  `mongod --replSet rs0` and run `rs.initiate()` once in `mongosh`.
- Existing databases work as they are: new fields are optional and nothing needs migrating.
- Stock is decremented transactionally when a sale is completed, and restored if an
  invoice is voided.
- Purchase orders add stock to inventory only once marked "received".
- Invoice numbers use the prefix configured in Store Settings (default `INV-`).
- PDF invoices are generated server-side with PDFKit and streamed as a download.
