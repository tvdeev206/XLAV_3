import React from 'react';
import {
  Activity,
  Camera,
  Cpu,
  History,
  Layers,
  Loader2,
  Moon,
  Server,
  Settings2,
  Sparkles,
  Sun,
} from 'lucide-react';
import { EngineMode, ModelStatus, WorkspaceTab } from '../types/classification';

interface HeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  engine: EngineMode;
  modelStatus: ModelStatus;
  backendDetail: string;
  batchCount: number;
  historyCount: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  engine,
  modelStatus,
  backendDetail,
  batchCount,
  historyCount,
  darkMode,
  onToggleDarkMode,
  onOpenSettings,
}) => {
  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'studio',
      label: 'Classify Studio',
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: 'batch',
      label: 'Batch Queue',
      icon: <Layers className="w-4 h-4" />,
      badge: batchCount > 0 ? batchCount : undefined,
    },
    {
      id: 'camera',
      label: 'Live Camera',
      icon: <Camera className="w-4 h-4" />,
    },
    {
      id: 'history',
      label: 'History & Metrics',
      icon: <History className="w-4 h-4" />,
      badge: historyCount > 0 ? historyCount : undefined,
    },
  ];

  const renderStatusDot = () => {
    if (engine === 'custom-api') {
      return <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.7)]" />;
    }
    if (modelStatus === 'loading') {
      return <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />;
    }
    if (modelStatus === 'ready') {
      return <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.7)]" />;
    }
    if (modelStatus === 'fallback') {
      return <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />;
    }
    return <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />;
  };

  return (
    <header className="sticky top-0 z-30 border-b border-sky-200/70 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl shadow-xs shadow-sky-500/5">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand Identity */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-500 flex items-center justify-center shadow-md shadow-sky-500/30 shrink-0">
            <Activity className="w-5 h-5 text-white stroke-[2.3]" />
          </div>
          <div className="leading-tight truncate">
            <div className="flex items-center gap-2">
              <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
                SpectraVision
              </span>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-300 border border-sky-400/30">
                v2.4 Bright
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 hidden md:block">
              Neural Image Classification & Inspection Suite
            </p>
          </div>
        </div>

        {/* Workspace Navigation Tabs */}
        <nav className="flex items-center gap-1 p-1 rounded-xl bg-sky-50/90 dark:bg-slate-800/90 border border-sky-200/70 dark:border-slate-700/80 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-sm shadow-sky-500/10 border border-sky-200/80 dark:border-slate-600'
                    : 'text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/50'
                }`}
              >
                <span className={active ? 'text-sky-500 dark:text-sky-400' : 'text-slate-400'}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[11px] font-mono font-semibold ${
                      active
                        ? 'bg-sky-500/15 text-blue-600 dark:text-sky-300'
                        : 'bg-sky-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Engine Status & Utility Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenSettings}
            title="Configure Classification Engine & Custom API"
            className="hidden lg:flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-sky-50/80 hover:bg-sky-100/80 dark:bg-slate-800 dark:hover:bg-slate-700 border border-sky-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            {renderStatusDot()}
            <span className="flex items-center gap-1.5 font-mono">
              {engine === 'custom-api' ? (
                <>
                  <Server className="w-3.5 h-3.5 text-cyan-500" />
                  <span>Custom REST API</span>
                </>
              ) : (
                <>
                  <Cpu className="w-3.5 h-3.5 text-blue-500" />
                  <span>{backendDetail || 'MobileNet v2'}</span>
                </>
              )}
            </span>
          </button>

          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 hover:from-sky-400 hover:via-blue-400 hover:to-indigo-400 text-white shadow-md shadow-sky-500/25 transition-all cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Engine & API</span>
          </button>

          <button
            onClick={onToggleDarkMode}
            aria-label="Toggle color theme"
            title={darkMode ? 'Switch to Bright Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-xl border border-sky-200/80 dark:border-slate-700 bg-sky-50/80 dark:bg-slate-800 text-amber-500 dark:text-amber-300 hover:bg-sky-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
        </div>
      </div>
    </header>
  );
};
