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

  const activeCat = CATEGORIES.find((c) => c.id === selectedCategory);

  const grouped =
    selectedCategory === 'all' && !q
      ? CATEGORIES.map((cat) => ({
          cat,
          tools: filtered.filter((t) => t.category === cat.id),
        }))
      : null;

  const renderCard = (tool: (typeof TOOLS)[number]) => {
    const meta = [tool.badge, tool.batch ? 'Batch' : null].filter(Boolean).join(' · ');
    return (
      <button
        key={tool.id}
        type="button"
        onClick={() => onSelectTool(tool.id)}
        className="group flex flex-col rounded-md border border-line bg-panel p-4 text-left transition-colors hover:border-line-strong hover:bg-elevated"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-chrome text-ink-secondary transition-colors group-hover:text-ink">
            <ToolIcon name={tool.icon} className="h-4 w-4" />
          </div>
          {meta && <span className="text-[11px] text-ink-muted">{meta}</span>}
        </div>
        <h3 className="text-[13px] font-medium text-ink">{tool.name}</h3>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">{tool.shortDesc}</p>
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
      {(activeCat || q) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
          <p className="text-[12.5px] text-ink-secondary">
            {q
              ? `${filtered.length} tool${filtered.length === 1 ? '' : 's'} matching "${searchQuery}"`
              : activeCat?.description}
          </p>
          <div className="flex items-center gap-3 text-[12px]">
            <span className="tabular-nums text-ink-muted">
              {filtered.length} {filtered.length === 1 ? 'tool' : 'tools'}
            </span>
            {activeCat && (
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className="font-medium text-accent-ink hover:underline"
              >
                Show all {TOOLS.length}
              </button>
            )}
            {q && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="font-medium text-accent-ink hover:underline"
              >
                Clear search
              </button>
            )}
          </div>
        </div>
      )}

      {grouped ? (
        <div className="space-y-8 pb-8">
          {grouped.map(({ cat, tools }) => (
            <section key={cat.id}>
              <div className="mb-3 flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="text-[13.5px] font-semibold tracking-tight text-ink">
                    {cat.label}
                  </h2>
                  <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                    {tools.length}
                  </span>
                </div>
                <span className="hidden text-[12px] text-ink-muted sm:inline">
                  {cat.description}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {tools.map(renderCard)}
              </div>
            </section>
          ))}
        </div>
      ) : filtered.length ? (
        <div className="grid grid-cols-1 gap-2.5 pb-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map(renderCard)}
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-line bg-panel py-14 text-center">
          <p className="text-[13px] text-ink-secondary">No tools matched "{searchQuery}".</p>
          <button
            type="button"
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
