import React from 'react';
import {
  Sun,
  Moon,
  Search,
  Workflow,
  History,
  Download,
  ShieldCheck,
  Home,
} from 'lucide-react';
import { isElectronApp } from '../lib/pdfUtils';
import { TOOLS } from '../data/toolCatalog';

interface NavbarProps {
  dark: boolean;
  onToggleDark: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onGoHome: () => void;
  onOpenWorkflows: () => void;
  onOpenHistory: () => void;
  activeView: 'home' | 'tool' | 'workflows';
}

export const Navbar: React.FC<NavbarProps> = ({
  dark,
  onToggleDark,
  searchQuery,
  onSearchChange,
  onGoHome,
  onOpenWorkflows,
  onOpenHistory,
  activeView,
}) => {
  const desktopMode = isElectronApp();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left transition hover:opacity-90"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-red-600 text-xs font-black tracking-tight text-white shadow-sm">
            PDF
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              PDF Studio
              <span className="hidden rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 sm:inline-block dark:bg-emerald-950 dark:text-emerald-300">
                100% Free
              </span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              PowerTools • No login • No limits
            </div>
          </div>
        </button>

        <div className="relative hidden max-w-sm flex-1 md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (activeView !== 'home') onGoHome();
            }}
            placeholder={`Search ${TOOLS.length} tools... (e.g. merge, OCR, translate)`}
            className="w-full rounded-xl border border-slate-200 bg-slate-100/80 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-rose-400 focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-rose-500 dark:focus:bg-slate-950"
          />
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          {activeView !== 'home' && (
            <button
              onClick={onGoHome}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              title="All Tools"
            >
              <Home className="h-4 w-4" />
              <span className="hidden sm:inline">All Tools</span>
            </button>
          )}
          <button
            onClick={onOpenWorkflows}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
              activeView === 'workflows'
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
            title="Workflow Builder"
          >
            <Workflow className="h-4 w-4" />
            <span className="hidden lg:inline">Workflows</span>
          </button>
          <button
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            title="Local Task History"
          >
            <History className="h-4 w-4" />
            <span className="hidden lg:inline">History</span>
          </button>
          {!desktopMode && (
            <a
              href="https://github.com/Ice54/PowerTools/releases"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-rose-300 hover:text-rose-600 sm:inline-flex dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-rose-500"
            >
              <Download className="h-3.5 w-3.5" />
              Desktop App
            </a>
          )}
          <span
            title="All files stay on your device"
            className="hidden items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1.5 text-[11px] font-medium text-emerald-700 xl:inline-flex dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Offline Private
          </span>
          <button
            onClick={onToggleDark}
            className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Toggle dark mode"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </nav>
      </div>
    </header>
  );
};

