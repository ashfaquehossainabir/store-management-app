import {
  LayoutDashboard, ShoppingCart, Package, Tags, Users, Truck, ClipboardList,
  Receipt, UserCog, Settings, History, BarChart3, ShieldCheck, Coins, Wallet,
} from 'lucide-react';

const MANAGERS = ['admin', 'manager'];
const ADMINS = ['admin'];

const GROUPS = [
  {
    items: [
      { to: '/', end: true, label: 'Dashboard', Icon: LayoutDashboard },
      { to: '/pos', label: 'Point of Sale', Icon: ShoppingCart },
      { to: '/invoices', label: 'Invoices', Icon: Receipt },
      { to: '/register', label: 'Cash Register', Icon: Coins },
    ],
  },
  {
    heading: 'Inventory',
    items: [
      { to: '/products', end: true, label: 'Products', Icon: Package },
      { to: '/categories', label: 'Categories', Icon: Tags },
      { to: '/purchases', label: 'Purchase Orders', Icon: ClipboardList, roles: MANAGERS },
      { to: '/products/stock-history', label: 'Stock History', Icon: History, roles: MANAGERS },
    ],
  },
  {
    heading: 'People',
    items: [
      { to: '/customers', label: 'Customers', Icon: Users },
      { to: '/suppliers', label: 'Suppliers', Icon: Truck, roles: MANAGERS },
    ],
  },
  {
    heading: 'Money',
    items: [
      { to: '/expenses', label: 'Expenses', Icon: Wallet, roles: MANAGERS },
      { to: '/reports', label: 'Reports', Icon: BarChart3, roles: MANAGERS },
    ],
  },
  {
    heading: 'Admin',
    items: [
      { to: '/users', label: 'Team & Access', Icon: UserCog, roles: ADMINS },
      { to: '/activity-log', label: 'Activity Log', Icon: ShieldCheck, roles: ADMINS },
      { to: '/settings', label: 'Store Settings', Icon: Settings, roles: ADMINS },
    ],
  },
];

export function navGroupsFor(role) {
  return GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || i.roles.includes(role)) })).filter((g) => g.items.length > 0);
}

/** The four most used screens, shown in the bottom bar on phones. */
export const MOBILE_TABS = [
  { to: '/', end: true, label: 'Home', Icon: LayoutDashboard },
  { to: '/invoices', label: 'Invoices', Icon: Receipt },
  { to: '/pos', label: 'Sell', Icon: ShoppingCart, main: true },
  { to: '/products', label: 'Products', Icon: Package },
];
