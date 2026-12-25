import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { SetupWizardModal } from '@/components/onboarding/SetupWizardModal';
import { Sidebar } from './Sidebar';
import { TopStatusBar } from './TopStatusBar';

export function AppShell({ children }: { children: ReactNode }) {
  const { toast, clearToast } = useAppStore();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopStatusBar />
        <main className="flex-1 overflow-y-auto px-6 py-6">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      <SetupWizardModal />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3 shadow-2xl"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-sky-400" />
          )}
          <span className="text-sm text-[var(--text-primary)]">{toast.message}</span>
          <button
            type="button"
            onClick={clearToast}
            className="ml-2 rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
