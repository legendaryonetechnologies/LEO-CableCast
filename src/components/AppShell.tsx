import React, { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Tv,
  Users,
  HardDrive,
  Headphones,
  ReceiptIndianRupee,
  Wallet,
  Sparkles,
  MessageSquare,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Building2,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ToastStack } from './ui';
import { useAppStore } from '../store/useAppStore';
import { can, DEMO_ROLES, getRoleMeta } from '../domain/permissions';
import type { DemoRole, ModuleKey } from '../domain/types';
import { cn, formatDisplayDate } from '../domain/calculations';

interface NavGroup {
  label: string;
  items: Array<{
    key: ModuleKey;
    label: string;
    to: string;
    icon: React.ReactNode;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { key: 'dashboard', label: 'Dashboard', to: '/', icon: <LayoutDashboard className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Cable Operations',
    items: [
      { key: 'catalogue', label: 'Channels & Packages', to: '/catalogue', icon: <Tv className="h-4 w-4" /> },
      { key: 'subscribers', label: 'Subscribers', to: '/subscribers', icon: <Users className="h-4 w-4" /> },
      { key: 'inventory', label: 'STB Inventory', to: '/inventory', icon: <HardDrive className="h-4 w-4" /> },
      { key: 'service_desk', label: 'Service Desk', to: '/service-desk', icon: <Headphones className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Revenue & Ledger',
    items: [
      { key: 'billing', label: 'Renewals & Billing', to: '/billing', icon: <ReceiptIndianRupee className="h-4 w-4" /> },
      { key: 'collections', label: 'Collections', to: '/collections', icon: <Wallet className="h-4 w-4" /> },
      { key: 'reports', label: 'Reports Centre', to: '/reports', icon: <BarChart3 className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Tools & Admin',
    items: [
      { key: 'assistant', label: 'Local Assistant', to: '/assistant', icon: <Sparkles className="h-4 w-4" /> },
      { key: 'communications', label: 'Communications', to: '/communications', icon: <MessageSquare className="h-4 w-4" /> },
      { key: 'settings', label: 'Settings', to: '/settings', icon: <Settings className="h-4 w-4" /> },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const currentRole = useAppStore((s) => s.currentRole);
  const setRole = useAppStore((s) => s.setRole);
  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const setActiveBranch = useAppStore((s) => s.setActiveBranch);
  const branches = useAppStore((s) => s.branches);
  const settings = useAppStore((s) => s.settings);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const globalSearch = useAppStore((s) => s.globalSearch);
  const setGlobalSearch = useAppStore((s) => s.setGlobalSearch);
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const invoices = useAppStore((s) => s.invoices);
  const tickets = useAppStore((s) => s.tickets);
  const subscribers = useAppStore((s) => s.subscribers);

  const roleMeta = getRoleMeta(currentRole);

  const notifications = useMemo(() => {
    const overdue = invoices
      .filter((i) => i.status === 'overdue' && (activeBranchId === 'ALL' || i.branchId === activeBranchId))
      .slice(0, 4)
      .map((i) => ({
        id: i.id,
        title: `Overdue: ${i.ref}`,
        detail: `${i.subscriberAlias} · due ${formatDisplayDate(i.dueDate)}`,
        to: '/billing',
      }));
    const urgentTickets = tickets
      .filter((t) => (t.priority === 'urgent' || t.priority === 'high') && !['resolved', 'closed', 'cancelled'].includes(t.status))
      .filter((t) => activeBranchId === 'ALL' || t.branchId === activeBranchId)
      .slice(0, 3)
      .map((t) => ({
        id: t.id,
        title: `Ticket: ${t.ref} (${t.priority})`,
        detail: t.reportedComplaint,
        to: '/service-desk',
      }));
    const pendingSubs = subscribers
      .filter((s) => s.status === 'pending_activation' && (activeBranchId === 'ALL' || s.branchId === activeBranchId))
      .slice(0, 2)
      .map((s) => ({
        id: s.id,
        title: `Pending Activation: ${s.ref}`,
        detail: s.alias,
        to: '/subscribers',
      }));
    return [...overdue, ...urgentTickets, ...pendingSubs];
  }, [invoices, tickets, subscribers, activeBranchId]);

  const currentPageLabel = useMemo(() => {
    for (const group of NAV_GROUPS) {
      const match = group.items.find((item) =>
        item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
      );
      if (match) return match.label;
    }
    return 'Dashboard';
  }, [location.pathname]);

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-graphite-900 text-graphite-200">
      <div className="flex h-16 items-center justify-between border-b border-graphite-800 px-3.5">
        <BrandLogo compact={!isMobile && collapsed} />
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-md p-1.5 text-graphite-400 hover:bg-graphite-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-md p-1 text-graphite-400 hover:bg-graphite-800 hover:text-white"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => can(currentRole, item.key, 'view'));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              {(!collapsed || isMobile) && (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-graphite-400">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.key}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    title={!isMobile && collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-brand-violet-600/20 text-white ring-1 ring-brand-violet-500/40'
                          : 'text-graphite-300 hover:bg-graphite-800 hover:text-white',
                        !isMobile && collapsed && 'justify-center px-0'
                      )
                    }
                  >
                    <span className="shrink-0">{item.icon}</span>
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-graphite-800 p-3">
        {!collapsed || isMobile ? (
          <div className="rounded-lg bg-graphite-950/60 p-2.5 text-[11px] text-graphite-400">
            <div className="flex items-center gap-1.5 font-medium text-brand-gold-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Frontend Demo Mode</span>
            </div>
            <p className="mt-1 leading-relaxed text-graphite-400">
              Local browser data only. Powered by{' '}
              <a
                href={settings.websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="text-brand-violet-300 hover:underline"
              >
                Legendary One
              </a>
              .
            </p>
          </div>
        ) : (
          <div className="flex justify-center" title="Powered by Legendary One">
            <ShieldCheck className="h-4 w-4 text-brand-gold-400" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-graphite-50 dark:bg-graphite-950">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'no-print hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 transition-all duration-200 border-r border-graphite-800',
          collapsed ? 'lg:w-16' : 'lg:w-64'
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-graphite-950/65" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 max-w-[82vw]">{renderSidebarContent(true)}</div>
        </div>
      )}

      {/* Main area */}
      <div
        className={cn(
          'flex min-h-screen flex-1 flex-col transition-all duration-200',
          collapsed ? 'lg:pl-16' : 'lg:pl-64'
        )}
      >
        {/* Top Header */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-graphite-200 bg-white/95 px-4 backdrop-blur dark:border-graphite-800 dark:bg-graphite-900/95 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-graphite-600 hover:bg-graphite-100 lg:hidden dark:text-graphite-300 dark:hover:bg-graphite-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-graphite-500 dark:text-graphite-400">
              <span className="font-medium text-brand-violet-600 dark:text-brand-violet-400">LEO CableCast</span>
              <span>/</span>
              <span className="font-medium text-graphite-800 dark:text-graphite-200">{currentPageLabel}</span>
            </div>
            <div className="relative hidden md:block ml-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-graphite-400" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search refs, alias, STB, invoice..."
                aria-label="Global record search"
                className="w-60 rounded-lg border border-graphite-200 bg-graphite-50 py-1.5 pl-8 pr-3 text-xs text-graphite-900 placeholder:text-graphite-400 focus:border-brand-violet-500 focus:bg-white focus:outline-none dark:border-graphite-700 dark:bg-graphite-950 dark:text-graphite-100"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Branch selector */}
            <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-graphite-200 bg-graphite-50 px-2 py-1 dark:border-graphite-700 dark:bg-graphite-800">
              <Building2 className="h-3.5 w-3.5 text-brand-violet-600 dark:text-brand-violet-400 shrink-0" />
              <select
                value={activeBranchId}
                onChange={(e) => setActiveBranch(e.target.value)}
                aria-label="Select branch scope"
                className="bg-transparent text-xs font-medium text-graphite-800 focus:outline-none dark:text-graphite-100"
              >
                <option value="ALL">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light/dark theme"
              className="rounded-lg border border-graphite-200 p-1.5 text-graphite-600 hover:bg-graphite-100 dark:border-graphite-700 dark:text-graphite-300 dark:hover:bg-graphite-800"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4 text-brand-gold-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setRoleOpen(false);
                }}
                aria-label="View notifications"
                className="relative rounded-lg border border-graphite-200 p-1.5 text-graphite-600 hover:bg-graphite-100 dark:border-graphite-700 dark:text-graphite-300 dark:hover:bg-graphite-800"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-violet-600 px-1 text-[10px] font-bold text-white">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-graphite-200 bg-white p-2 shadow-xl dark:border-graphite-700 dark:bg-graphite-900">
                  <div className="flex items-center justify-between px-2 py-1.5 border-b border-graphite-100 dark:border-graphite-800">
                    <span className="text-xs font-semibold text-graphite-900 dark:text-white">Local Alerts</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-graphite-400 hover:text-graphite-700"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-graphite-100 dark:divide-graphite-800">
                    {notifications.length === 0 ? (
                      <p className="p-3 text-xs text-graphite-500">No urgent local alerts.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            navigate(n.to);
                            setNotifOpen(false);
                          }}
                          className="block w-full px-2.5 py-2 text-left hover:bg-graphite-50 dark:hover:bg-graphite-800"
                        >
                          <p className="text-xs font-medium text-graphite-900 dark:text-white">{n.title}</p>
                          <p className="truncate text-[11px] text-graphite-500 dark:text-graphite-400">{n.detail}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Role Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-graphite-200 bg-white px-2.5 py-1.5 text-xs hover:bg-graphite-50 dark:border-graphite-700 dark:bg-graphite-800 dark:hover:bg-graphite-700"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-violet-600 text-[10px] font-bold text-white">
                  {roleMeta.shortLabel.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden md:block text-left leading-tight">
                  <span className="block font-semibold text-graphite-900 dark:text-white">{roleMeta.shortLabel}</span>
                  <span className="block text-[10px] text-graphite-500 dark:text-graphite-400">Demo Role</span>
                </span>
              </button>
              {roleOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-graphite-200 bg-white p-2 shadow-xl dark:border-graphite-700 dark:bg-graphite-900">
                  <div className="border-b border-graphite-100 px-2 py-1.5 dark:border-graphite-800">
                    <p className="text-xs font-semibold text-graphite-900 dark:text-white">Switch Demo Role</p>
                    <p className="text-[10px] text-amber-600 dark:text-amber-400">
                      Demo roles — not secure authentication
                    </p>
                  </div>
                  <div className="mt-1 max-h-72 overflow-y-auto space-y-0.5">
                    {DEMO_ROLES.map((r) => (
                      <button
                        key={r.role}
                        type="button"
                        onClick={() => {
                          setRole(r.role as DemoRole);
                          setRoleOpen(false);
                        }}
                        className={cn(
                          'block w-full rounded-lg px-2.5 py-2 text-left transition-colors',
                          currentRole === r.role
                            ? 'bg-brand-violet-50 text-brand-violet-900 dark:bg-brand-violet-900/30 dark:text-brand-violet-100'
                            : 'hover:bg-graphite-50 dark:hover:bg-graphite-800'
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">{r.label}</span>
                          {currentRole === r.role && (
                            <span className="rounded bg-brand-violet-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[10px] text-graphite-500 dark:text-graphite-400">
                          {r.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-4 sm:p-6">{children}</main>

        {/* Subtle Footer */}
        <footer className="no-print border-t border-graphite-200 bg-white px-4 py-3 text-[11px] text-graphite-500 dark:border-graphite-800 dark:bg-graphite-900 dark:text-graphite-400 sm:px-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <span>
              <strong>LEO CableCast</strong> — {settings.tagline} · Demo roles &amp; synthetic data only (no real billing, provisioning, or external messaging).
            </span>
            <span>
              Powered by{' '}
              <a
                href={settings.websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-brand-violet-600 hover:underline dark:text-brand-violet-400"
              >
                Legendary One
              </a>
            </span>
          </div>
        </footer>
      </div>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
