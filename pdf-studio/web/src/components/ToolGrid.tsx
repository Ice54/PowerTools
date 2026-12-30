import React from 'react';
import { CATEGORIES, TOOLS } from '../data/toolCatalog';
import { ToolCategory, ToolId } from '../types/tools';
import { ToolIcon } from './ToolIcon';
import { ShieldCheck, Zap, Infinity as InfinityIcon, WifiOff, ArrowRight, Workflow } from 'lucide-react';

interface ToolGridProps {
  selectedCategory: ToolCategory | 'all';
  onSelectCategory: (cat: ToolCategory | 'all') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectTool: (id: ToolId) => void;
  onOpenWorkflows: () => void;
}

export const ToolGrid: React.FC<ToolGridProps> = ({
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  onSelectTool,
  onOpenWorkflows,
}) => {
  const q = searchQuery.trim().toLowerCase();
  const filtered = TOOLS.filter((tool) => {
    const matchCat = selectedCategory === 'all' || tool.category === selectedCategory;
    if (!matchCat) return false;
    if (!q) return true;
    return (
      tool.name.toLowerCase().includes(q) ||
      tool.shortDesc.toLowerCase().includes(q) ||
      tool.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });

  const grouped = selectedCategory === 'all' && !q
    ? CATEGORIES.map((cat) => ({
        cat,
        tools: filtered.filter((t) => t.category === cat.id),
      }))
    : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Hero */}
      {!q && selectedCategory === 'all' && (
        <section className="mb-8 rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white via-rose-50/50 to-indigo-50/40 p-6 shadow-sm sm:p-10 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30">
          <div className="max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              <Zap className="h-3.5 w-3.5" />
              {TOOLS.length} PDF Tools • Zero Login • Zero Daily Limit
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Every PDF tool you need,{' '}
              <span className="bg-gradient-to-r from-rose-600 to-orange-500 bg-clip-text text-transparent">
                100% private & free forever.
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg dark:text-slate-300">
              Merge, split, compress, convert, edit, sign, redact, compare, OCR, and encrypt PDFs
              directly inside your browser or offline desktop app. Your files never touch a server.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => onSelectTool('merge')}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
              >
                Merge PDFs Now
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={onOpenWorkflows}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Workflow className="h-4 w-4" />
                Build Workflow
              </button>
            </div>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-500" /> Files never leave your device
              </span>
              <span className="inline-flex items-center gap-1.5">
                <InfinityIcon className="h-4 w-4 text-rose-500" /> Unlimited tasks & file sizes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="h-4 w-4 text-sky-500" /> Works completely offline
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Mobile search */}
      <div className="mb-4 md:hidden">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={`Search ${TOOLS.length} tools...`}
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-900"
        />
      </div>

      {/* Category Pills */}
      <div className="mb-8 flex flex-wrap gap-2">
        <button
          onClick={() => onSelectCategory('all')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            selectedCategory === 'all'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
              : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-400 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
          }`}
        >
          All Tools ({TOOLS.length})
        </button>
        {CATEGORIES.map((cat) => {
          const count = TOOLS.filter((t) => t.category === cat.id).length;
          return (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                selectedCategory === cat.id
                  ? 'bg-rose-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-rose-300 hover:text-rose-600 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
              }`}
            >
              {cat.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Grouped or Filtered Grid */}
      {grouped ? (
        <div className="space-y-10">
          {grouped.map(({ cat, tools }) => (
            <section key={cat.id}>
              <div className="mb-4 flex items-baseline justify-between gap-4">
                <div>
                  <h2 className={`text-lg font-bold ${cat.color}`}>{cat.label}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{cat.description}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {tools.map((tool) => (
                  <button
                    key={tool.id}
                    onClick={() => onSelectTool(tool.id)}
                    className="group relative flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-rose-500/50"
                  >
                    <div className="mb-3 flex items-start justify-between">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm transition group-hover:scale-105 ${tool.accent}`}
                      >
                        <ToolIcon name={tool.icon} className="h-5 w-5" />
                      </div>
                      <div className="flex gap-1.5">
                        {tool.badge && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                            {tool.badge}
                          </span>
                        )}
                        {tool.batch && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            Batch
                          </span>
                        )}
                      </div>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-rose-600 dark:text-white dark:group-hover:text-rose-400">
                      {tool.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {tool.shortDesc}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : filtered.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((tool) => (
            <button
              key={tool.id}
              onClick={() => onSelectTool(tool.id)}
              className="group relative flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-rose-500/50"
            >
              <div className="mb-3 flex items-start justify-between">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm ${tool.accent}`}
                >
                  <ToolIcon name={tool.icon} className="h-5 w-5" />
                </div>
                {tool.badge && (
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    {tool.badge}
                  </span>
                )}
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-rose-600 dark:text-white">
                {tool.name}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {tool.shortDesc}
              </p>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm text-slate-500">No tools matched "{searchQuery}".</p>
          <button
            onClick={() => onSearchChange('')}
            className="mt-3 text-sm font-semibold text-rose-600 hover:underline"
          >
            Clear search
          </button>
        </div>
      )}
    </div>
  );
};

