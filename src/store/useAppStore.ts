import { create } from 'zustand';
import type {
  AIStatusReport,
  AppSettings,
  DashboardSummary,
  DependencyCheckReport,
  UserProfile,
} from '@/shared/types';
import { speakmate } from '@/lib/speakmateClient';

interface AppState {
  initialized: boolean;
  loading: boolean;
  user: UserProfile | null;
  settings: AppSettings | null;
  aiStatus: AIStatusReport | null;
  dependencies: DependencyCheckReport | null;
  dashboard: DashboardSummary | null;
  wizardOpen: boolean;
  toast: { id: number; type: 'info' | 'success' | 'error'; message: string } | null;

  bootstrap: () => Promise<void>;
  refreshDashboard: () => Promise<void>;
  refreshAIStatus: () => Promise<void>;
  refreshDependencies: () => Promise<void>;
  setUser: (user: UserProfile) => void;
  setSettings: (settings: AppSettings) => void;
  setWizardOpen: (open: boolean) => void;
  showToast: (type: 'info' | 'success' | 'error', message: string) => void;
  clearToast: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  loading: false,
  user: null,
  settings: null,
  aiStatus: null,
  dependencies: null,
  dashboard: null,
  wizardOpen: false,
  toast: null,

  bootstrap: async () => {
    set({ loading: true });
    try {
      const [user, settings, dashboard, aiStatus, dependencies] = await Promise.all([
        speakmate.user.getProfile(),
        speakmate.settings.get(),
        speakmate.dashboard.getSummary(),
        speakmate.ai.getStatus(),
        speakmate.ai.checkDependencies(),
      ]);

      applyThemeClass(settings.theme);

      set({
        initialized: true,
        loading: false,
        user,
        settings,
        dashboard,
        aiStatus,
        dependencies,
        wizardOpen: !user.onboardingCompleted,
      });
    } catch (err) {
      set({ loading: false, initialized: true });
      get().showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to initialize SpeakMate AI'
      );
    }
  },

  refreshDashboard: async () => {
    try {
      const dashboard = await speakmate.dashboard.getSummary();
      set({ dashboard, user: dashboard.user });
    } catch {
      // Ignore silent background refresh errors
    }
  },

  refreshAIStatus: async () => {
    try {
      const aiStatus = await speakmate.ai.getStatus();
      set({ aiStatus });
    } catch {
      // Ignore
    }
  },

  refreshDependencies: async () => {
    try {
      const dependencies = await speakmate.ai.checkDependencies();
      set({ dependencies });
    } catch {
      // Ignore
    }
  },

  setUser: (user) => set({ user }),
  setSettings: (settings) => {
    applyThemeClass(settings.theme);
    set({ settings });
  },
  setWizardOpen: (wizardOpen) => set({ wizardOpen }),

  showToast: (type, message) => {
    const id = Date.now();
    set({ toast: { id, type, message } });
    setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 4500);
  },

  clearToast: () => set({ toast: null }),
}));

export function applyThemeClass(theme: 'dark' | 'light'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('dark', 'light');
  root.classList.add(theme);
}
