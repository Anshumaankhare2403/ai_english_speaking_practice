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
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3.5 py-5 select-none">
      <div className="mb-6 flex items-center gap-3 px-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-emerald-400 text-slate-950 shadow-md shadow-sky-500/20">
          <Mic className="h-5 w-5 stroke-[2.4]" />
        </div>
        <div>
          <div className="text-base font-bold tracking-tight text-[var(--text-primary)]">
            SpeakMate AI
          </div>
          <div className="text-xs text-[var(--text-muted)]">English Speaking Tutor</div>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto pr-1" aria-label="Main Navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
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
                          ? 'bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30 shadow-xs'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]/65 hover:text-[var(--text-primary)]'
                      )
                    }
                  >
                    <Icon className={cn('h-4 w-4 shrink-0', item.highlight && 'text-emerald-400')} />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
          <Award className="h-4 w-4 text-emerald-400" />
          <span>Beginner-Friendly Mode</span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
          Ask one question at a time, speak calmly, and learn from gentle corrections.
        </p>
      </div>
    </aside>
  );
}
