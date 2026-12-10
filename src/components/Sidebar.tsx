import {
  Activity,
  Cpu,
  HeartPulse,
  Home,
  Menu,
  Scale,
  X,
} from 'lucide-react';
import type { NavView } from '../types/simulator';

interface SidebarProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  mobileOpen: boolean;
  onToggleMobile: () => void;
  onCloseMobile: () => void;
  runningFlags: {
    ards: boolean;
    bp: boolean;
    heat: boolean;
  };
}

interface NavItemConfig {
  id: NavView;
  label: string;
  shortLabel: string;
  icon: typeof Home;
  isRunning?: boolean;
}

export function Sidebar({
  activeView,
  onNavigate,
  mobileOpen,
  onToggleMobile,
  onCloseMobile,
  runningFlags,
}: SidebarProps) {
  const navItems: NavItemConfig[] = [
    {
      id: 'home',
      label: 'Home',
      shortLabel: 'Home',
      icon: Home,
    },
    {
      id: 'ards',
      label: 'Case Study I: Pulse Oximeter',
      shortLabel: 'Case Study I',
      icon: Activity,
      isRunning: runningFlags.ards,
    },
    {
      id: 'bp',
      label: 'Case Study II: BP Monitor',
      shortLabel: 'Case Study II',
      icon: HeartPulse,
      isRunning: runningFlags.bp,
    },
    {
      id: 'heat',
      label: 'Case Study III: Body Scale',
      shortLabel: 'Case Study III',
      icon: Scale,
      isRunning: runningFlags.heat,
    },
  ];

  const handleSelect = (id: NavView) => {
    onNavigate(id);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile compact header (kept slim for 15% sticky height budget) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-4 px-4 h-13 bg-[#0A1426] border-b border-slate-800/90">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center gap-2.5 text-left min-w-0 focus-visible:outline-2 focus-visible:outline-sky-400 rounded"
        >
          <Cpu className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold text-slate-100 truncate">
            Edge Computing Healthcare Simulator
          </span>
        </button>
        <button
          type="button"
          onClick={onToggleMobile}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-200 hover:bg-slate-800/80 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-950/75"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Fixed left sidebar (Desktop permanent, Mobile slide-over drawer) */}
      <aside
        aria-label="Primary navigation"
        className={`fixed top-0 left-0 z-50 h-screen w-72 bg-[#0A1426] border-r border-slate-800/90 flex flex-col transition-transform duration-200 ease-out lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="flex items-start gap-3 text-left focus-visible:outline-2 focus-visible:outline-sky-400 rounded"
          >
            <div className="mt-0.5 flex items-center justify-center w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400 shrink-0">
              <Cpu className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-50 leading-snug">
                Edge Computing Healthcare Simulator
              </span>
              <span className="block text-xs text-slate-400 mt-0.5">
                AI Edge Computing Course Lab
              </span>
            </div>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-3 rounded-lg text-left text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  isActive
                    ? 'bg-sky-500/15 text-sky-200 border border-sky-500/35 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-sky-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.isRunning && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-300 shrink-0">
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                      aria-hidden="true"
                    />
                    Live
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-1.5">
          <p className="font-medium text-slate-300">Client-Side Edge Lab</p>
          <p className="leading-relaxed">
            All sensor streams and inference logic execute locally inside your browser using 1 Hz simulation loops.
          </p>
        </div>
      </aside>
    </>
  );
}
