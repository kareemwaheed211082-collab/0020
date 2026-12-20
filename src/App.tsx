import { useState } from 'react';
import { AlertBanner } from './components/AlertBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/PWAWidgets';
import { QuickAdvanceModal, QuickCheckOutModal, QuickExpenseModal } from './components/QuickModals';
import { DailyStatusCard, Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AccountsView } from './components/views/AccountsView';
import { AppearanceView } from './components/views/AppearanceView';
import { CustomersView } from './components/views/CustomersView';
import { DeliveryView } from './components/views/DeliveryView';
import { EmployeesView } from './components/views/EmployeesView';
import { InvoicesLogView } from './components/views/InvoicesLogView';
import { InvoiceView } from './components/views/InvoiceView';
import { ProductsView } from './components/views/ProductsView';
import { AppProvider, useApp } from './context/AppContext';

function AppShell() {
  const { activeSection, theme, appLayout } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isHorizontal = appLayout.navPosition === 'top' || appLayout.navPosition === 'bottom';
  const layoutFlexClass = isHorizontal
    ? 'flex-col'
    : appLayout.navPosition === 'left'
    ? 'flex-row-reverse'
    : 'flex-row';

  const maxWidthClass =
    appLayout.maxWidthMode === 'narrow'
      ? 'max-w-[1180px]'
      : appLayout.maxWidthMode === 'full'
      ? 'max-w-none'
      : 'max-w-[1440px]';

  const densityPaddingClass =
    appLayout.contentDensity === 'compact'
      ? 'px-2.5 py-2.5 sm:px-4 sm:py-3.5'
      : appLayout.contentDensity === 'comfortable'
      ? 'px-4 py-5 sm:px-8 sm:py-8'
      : 'px-3 py-4 sm:px-6 sm:py-6';

  const sidebarNode = (
    <Sidebar
      mobileOpen={mobileMenuOpen}
      onCloseMobile={() => setMobileMenuOpen(false)}
    />
  );

  const showFooterStatusBar =
    appLayout.showDailyStatusCard &&
    (appLayout.dailyStatusPosition === 'footer-bar' || isHorizontal);

  return (
    <div
      dir="rtl"
      className={`kp-app-bg kp-text-aligned flex min-h-screen w-full overflow-x-clip ${layoutFlexClass}`}
      style={{
        backgroundColor: theme.bgColor,
        color: theme.textColor,
      }}
    >
      {!isHorizontal && sidebarNode}

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        {appLayout.navPosition === 'top' && sidebarNode}

        <main className={`mx-auto w-full flex-1 ${maxWidthClass} ${densityPaddingClass}`}>
          {activeSection === 'accounts' && <AccountsView />}
          {activeSection === 'invoice' && <InvoiceView />}
          {activeSection === 'invoices' && <InvoicesLogView />}
          {activeSection === 'delivery' && <DeliveryView />}
          {activeSection === 'products' && <ProductsView />}
          {activeSection === 'customers' && <CustomersView />}
          {activeSection === 'employees' && <EmployeesView />}
          {activeSection === 'appearance' && <AppearanceView />}
        </main>

        {showFooterStatusBar && <DailyStatusCard variant="bar" />}
        {appLayout.navPosition === 'bottom' && sidebarNode}
      </div>

      <AlertBanner />
      <OfflineIndicator />
      <QuickExpenseModal />
      <QuickAdvanceModal />
      <QuickCheckOutModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
