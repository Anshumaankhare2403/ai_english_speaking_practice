import { NavLink } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Cpu,
  Flame,
  LayoutDashboard,
  Mic,
  Settings,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { SpeakMateLogo } from '@/components/brand/SpeakMateLogo';
import { cn } from '@/lib/utils';

const NAV_GROUPS = [
  {
    label: 'Speak & Practice',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/speaking', label: 'AI Speaking', icon: Mic, highlight: true },
      { to: '/interview', label: 'Interview Prep', icon: Briefcase },
    ],
  },
  {
    label: 'Core English Skills',
    items: [
      { to: '/grammar', label: 'Grammar Lab', icon: Sparkles },
      { to: '/pronunciation', label: 'Pronunciation', icon: Volume2 },
      { to: '/vocabulary', label: 'Vocabulary', icon: BookOpen },
    ],
  },
  {
    label: 'Growth & System',
    items: [
      { to: '/challenges', label: 'Daily Challenges', icon: Flame },
      { to: '/progress', label: 'Learning Progress', icon: BarChart3 },
      { to: '/models', label: 'AI Model Manager', icon: Cpu },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function Sidebar() {
  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-5 select-none">
      <div className="mb-6 px-1">
        <SpeakMateLogo size="md" subtitle="ENGLISH™" />
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto pr-1" aria-label="Main Navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="editorial-kicker mb-2 px-2.5">
              {group.label}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150',
                        isActive
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold shadow-xs'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]/75 hover:text-[var(--text-primary)]'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
          <Award className="h-4 w-4" />
          <span>Beginner Studio</span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
          One clear question at a time. Calm pacing with gentle, practical corrections.
        </p>
      </div>
    </aside>
  );
}
