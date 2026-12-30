import React from 'react';
import { CATEGORIES, TOOLS } from '../data/toolCatalog';
import { ToolCategory, ToolId } from '../types/tools';
import { ToolIcon } from './ToolIcon';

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

  const grouped =
    selectedCategory === 'all' && !q
      ? CATEGORIES.map((cat) => ({
          cat,
          tools: filtered.filter((t) => t.category === cat.id),
        }))
      : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
      {/* Underline Category Tabs (matching Cull) */}
      <div className="mb-6 flex items-center gap-5 overflow-x-auto border-b border-line">
        <button
          onClick={() => onSelectCategory('all')}
          className={`shrink-0 border-b-2 pb-2.5 text-[12.5px] transition ${
            selectedCategory === 'all'
              ? 'border-accent font-medium text-ink'
              : 'border-transparent text-ink-secondary hover:text-ink'
          }`}
        >
          All <span className="ml-1 tabular-nums text-[11px] text-ink-muted">{TOOLS.length}</span>
        </button>
        {CATEGORIES.map((cat) => {
          const count = TOOLS.filter((t) => t.category === cat.id).length;
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className={`shrink-0 border-b-2 pb-2.5 text-[12.5px] transition ${
                active
                  ? 'border-accent font-medium text-ink'
                  : 'border-transparent text-ink-secondary hover:text-ink'
              }`}
            >
              {cat.label.replace(' PDF', '')}{' '}
              <span className="ml-1 tabular-nums text-[11px] text-ink-muted">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Grouped or Filtered Grid */}
      {grouped ? (
        <div className="space-y-8 pb-8">
          {grouped.map(({ cat, tools }) => (
            <section key={cat.id}>
              <div className="mb-3 flex items-baseline justify-between gap-4">
                <h2 className="text-[13px] font-semibold tracking-tight text-ink">{cat.label}</h2>
                <span className="hidden text-[11.5px] text-ink-muted sm:inline">
                  {cat.description}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {tools.map((tool) => (
                  <button
                    key={tool.id}
                    onClick={() => onSelectTool(tool.id)}
                    className="group flex flex-col rounded-md border border-line bg-panel p-4 text-left transition hover:border-line-strong hover:bg-elevated"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-chrome text-ink-secondary transition group-hover:text-ink">
                        <ToolIcon name={tool.icon} className="h-4 w-4" />
                      </div>
                      <div className="flex items-center gap-2">
                        {tool.badge && (
                          <span className="text-[10.5px] font-medium text-ink-muted">
                            {tool.badge}
                          </span>
                        )}
                        {tool.batch && (
                          <span className="text-[10.5px] text-ink-muted">Batch</span>
                        )}
                      </div>
                    </div>
                    <h3 className="text-[13px] font-medium text-ink">{tool.name}</h3>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
                      {tool.shortDesc}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : filtered.length ? (
        <div className="grid grid-cols-1 gap-2.5 pb-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((tool) => (
            <button
              key={tool.id}
              onClick={() => onSelectTool(tool.id)}
              className="group flex flex-col rounded-md border border-line bg-panel p-4 text-left transition hover:border-line-strong hover:bg-elevated"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-chrome text-ink-secondary transition group-hover:text-ink">
                  <ToolIcon name={tool.icon} className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-2">
                  {tool.badge && (
                    <span className="text-[10.5px] font-medium text-ink-muted">{tool.badge}</span>
                  )}
                  {tool.batch && <span className="text-[10.5px] text-ink-muted">Batch</span>}
                </div>
              </div>
              <h3 className="text-[13px] font-medium text-ink">{tool.name}</h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
                {tool.shortDesc}
              </p>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-line bg-panel py-14 text-center">
          <p className="text-[13px] text-ink-secondary">No tools matched "{searchQuery}".</p>
          <button
            onClick={() => onSearchChange('')}
            className="mt-2.5 text-[12.5px] font-medium text-accent-ink hover:underline"
          >
            Clear search
          </button>
        </div>
      )}
    </div>
  );
};
