import type { IconComponent } from '$lib/types';
import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
import FileText from '@lucide/svelte/icons/file-text';
import PiggyBank from '@lucide/svelte/icons/piggy-bank';
import Activity from '@lucide/svelte/icons/activity';
import Settings from '@lucide/svelte/icons/settings';

/** Single source of truth for routes. Link with these helpers; never hand-write paths. */
export const routes = {
  landing: '/',
  welcome: '/welcome',
  dashboard: '/dashboard',
  invoices: '/invoices',
  newInvoice: '/invoices/new',
  invoice: (id: string) => `/invoices/${id}`,
  savings: '/savings',
  activity: '/activity',
  settings: '/settings',
  pay: (id: string) => `/pay/${id}`,
  release: (id: string) => `/pay/${id}/release`
} as const;

export interface NavItem { href: string; label: string; icon: IconComponent; }
/** Order matters: first four are the mobile tabs; Settings lives in the mobile "More" sheet. */
export const navItems: NavItem[] = [
  { href: routes.dashboard, label: 'Dashboard', icon: LayoutDashboard },
  { href: routes.invoices, label: 'Invoices', icon: FileText },
  { href: routes.savings, label: 'Savings', icon: PiggyBank },
  { href: routes.activity, label: 'Activity', icon: Activity },
  { href: routes.settings, label: 'Settings', icon: Settings }
];
