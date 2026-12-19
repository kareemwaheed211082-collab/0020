import { useCallback, useState } from 'react';
import { AlertBanner } from './components/AlertBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/PWAWidgets';
import { QuickAdvanceModal, QuickExpenseModal } from './components/QuickModals';
import { Sidebar } from './components/Sidebar';
import { TopBar, type InvoiceToolbarActions } from './components/TopBar';
import { AccountsView } from './components/views/AccountsView';
import { AppearanceView } from './components/views/AppearanceView';
import { CustomersView } from './components/views/CustomersView';
import { EmployeesView } from './components/views/EmployeesView';
import { InvoiceView } from './components/views/InvoiceView';
import { ProductsView } from './components/views/ProductsView';
import { AppProvider, useApp } from './context/AppContext';

function AppShell() {
  const { activeSection, theme } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [invoiceActions, setInvoiceActions] = useState<InvoiceToolbarActions | null>(null);

  const registerToolbarActions = useCallback((actions: InvoiceToolbarActions | null) => {
    setInvoiceActions(actions);
  }, []);

  // Dynamically flip sidebar position between right and left as configured in Appearance settings
  const layoutFlexClass =
    theme.sidebarPosition === 'left' ? 'flex-row-reverse' : 'flex-row';

  return (
    <div
      dir="rtl"
      className={`kp-app-bg kp-text-aligned flex min-h-screen w-full overflow-x-clip ${layoutFlexClass}`}
      style={{
        backgroundColor: theme.bgColor,
        color: theme.textColor,
      }}
    >
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          invoiceActions={invoiceActions}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-4 sm:px-6 sm:py-6">
          {activeSection === 'invoice' && (
            <InvoiceView registerToolbarActions={registerToolbarActions} />
          )}
          {activeSection === 'accounts' && <AccountsView />}
          {activeSection === 'products' && <ProductsView />}
          {activeSection === 'customers' && <CustomersView />}
          {activeSection === 'employees' && <EmployeesView />}
          {activeSection === 'appearance' && <AppearanceView />}
        </main>
      </div>

      <AlertBanner />
      <OfflineIndicator />
      <QuickExpenseModal />
      <QuickAdvanceModal />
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
