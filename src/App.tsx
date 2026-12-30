import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { Card } from './components/ui';
import { DashboardPage } from './pages/DashboardPage';
import { CataloguePage } from './pages/CataloguePage';
import { SubscribersPage } from './pages/SubscribersPage';
import { SubscriberDetailPage } from './pages/SubscriberDetailPage';
import { InventoryPage } from './pages/InventoryPage';
import { ServiceDeskPage } from './pages/ServiceDeskPage';
import { BillingPage } from './pages/BillingPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { AssistantPage } from './pages/AssistantPage';
import { CommunicationsPage } from './pages/CommunicationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { useAppStore } from './store/useAppStore';
import { can, getRoleMeta } from './domain/permissions';
import type { ModuleKey } from './domain/types';

function RoleGuard({ module, children }: { module: ModuleKey; children: React.ReactNode }) {
  const currentRole = useAppStore((s) => s.currentRole);
  if (!can(currentRole, module, 'view')) {
    const meta = getRoleMeta(currentRole);
    return (
      <Card className="mx-auto max-w-md p-6 text-center space-y-2">
        <ShieldAlert className="mx-auto h-8 w-8 text-amber-500" />
        <h2 className="text-base font-semibold text-graphite-900 dark:text-white">
          Access Restricted for {meta.label}
        </h2>
        <p className="text-xs text-graphite-500">
          Your current demo role does not include view access to <strong>{module.replace('_', ' ')}</strong>. Switch roles from the top-right profile menu to inspect this module.
        </p>
      </Card>
    );
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route
            path="/catalogue"
            element={<RoleGuard module="catalogue"><CataloguePage /></RoleGuard>}
          />
          <Route
            path="/subscribers"
            element={<RoleGuard module="subscribers"><SubscribersPage /></RoleGuard>}
          />
          <Route
            path="/subscribers/:id"
            element={<RoleGuard module="subscribers"><SubscriberDetailPage /></RoleGuard>}
          />
          <Route
            path="/inventory"
            element={<RoleGuard module="inventory"><InventoryPage /></RoleGuard>}
          />
          <Route
            path="/service-desk"
            element={<RoleGuard module="service_desk"><ServiceDeskPage /></RoleGuard>}
          />
          <Route
            path="/billing"
            element={<RoleGuard module="billing"><BillingPage /></RoleGuard>}
          />
          <Route
            path="/collections"
            element={<RoleGuard module="collections"><CollectionsPage /></RoleGuard>}
          />
          <Route
            path="/assistant"
            element={<RoleGuard module="assistant"><AssistantPage /></RoleGuard>}
          />
          <Route
            path="/communications"
            element={<RoleGuard module="communications"><CommunicationsPage /></RoleGuard>}
          />
          <Route
            path="/reports"
            element={<RoleGuard module="reports"><ReportsPage /></RoleGuard>}
          />
          <Route
            path="/settings"
            element={<RoleGuard module="settings"><SettingsPage /></RoleGuard>}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
