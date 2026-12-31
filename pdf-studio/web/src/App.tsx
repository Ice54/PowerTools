import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Info,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Sun,
  Trash2,
  Workflow,
  Wrench,
  X,
} from 'lucide-react';
import { ToolGrid } from './components/ToolGrid';
import { ToolIcon } from './components/ToolIcon';
import { WorkflowBuilder } from './components/WorkflowBuilder';
import { CATEGORIES, TOOL_BY_ID, TOOLS } from './data/toolCatalog';
import { HistoryEntry, ToolCategory, ToolId } from './types/tools';
import { addHistory, clearHistory, getElectronAPI, loadHistory, UpdateCheckResult } from './lib/pdfUtils';

import { MergeTool } from './tools/MergeTool';
import { SplitTool } from './tools/SplitTool';
import { PageGridTool } from './tools/PageGridTool';
import { ScanTool } from './tools/ScanTool';
import { CompressTool } from './tools/CompressTool';
import { RepairTool } from './tools/RepairTool';
import { ImagesToPdfTool } from './tools/ImagesToPdfTool';
import { OfficeToPdfTool } from './tools/OfficeToPdfTool';
import { PptxToPdfTool } from './tools/PptxToPdfTool';
import { UrlToPdfTool } from './tools/UrlToPdfTool';
import { PdfFromTool } from './tools/PdfFromTool';
import { EditAnnotateTool } from './tools/EditAnnotateTool';
import { SignTool } from './tools/SignTool';
import { WatermarkTool } from './tools/WatermarkTool';
import { PageNumbersTool } from './tools/PageNumbersTool';
import { CropTool } from './tools/CropTool';
import { FormsTool } from './tools/FormsTool';
import { MetadataTool } from './tools/MetadataTool';
import { SecurityTool } from './tools/SecurityTool';
import { RedactTool } from './tools/RedactTool';
import { CompareTool } from './tools/CompareTool';
import { OcrTool } from './tools/OcrTool';
import { TranslateTool } from './tools/TranslateTool';
import { SummaryTool } from './tools/SummaryTool';
import { NUpTool, GrayscaleTool } from './tools/PrintTools';
import { ReaderTool } from './tools/ReaderTool';

const THEME_KEY = 'folio_theme_v1';
const LEGACY_THEME_KEY = 'powertools_pdf_studio_theme';
const RELEASES_URL = 'https://github.com/Ice54/PowerTools/releases';

function suiteThemeToDark(suiteTheme?: string): boolean | null {
  const id = String(suiteTheme || '').trim().toLowerCase();
  if (id === 'powertools-obsidian' || id === 'obsidian') return true;
  if (id === 'powertools-alabaster' || id === 'alabaster') return false;
  return null;
}

export default function App() {
  const [themeFromUser, setThemeFromUser] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(THEME_KEY) || localStorage.getItem(LEGACY_THEME_KEY));
    } catch {
      return false;
    }
  });
  const [dark, setDark] = useState<boolean>(() => {
    const saved = localStorage.getItem(THEME_KEY) || localStorage.getItem(LEGACY_THEME_KEY);
    if (saved) return saved === 'dark';
    const suiteDark = suiteThemeToDark(getElectronAPI()?.suiteTheme);
    if (suiteDark !== null) return suiteDark;
    return window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : true;
  });
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [updateState, setUpdateState] = useState<{
    status: 'idle' | 'checking' | 'done' | 'error';
    result?: UpdateCheckResult;
    error?: string;
  }>({ status: 'idle' });
  const [activeView, setActiveView] = useState<'home' | 'tool' | 'workflows'>('home');
  const [activeTool, setActiveTool] = useState<ToolId>('merge');
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [pendingFile, setPendingFile] = useState<{ name: string; data: Uint8Array } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const api = getElectronAPI();
    if (!api) return;
    api.getPendingFile?.().then((f) => {
      if (f?.data) {
        setPendingFile({ name: f.name, data: new Uint8Array(f.data) });
        setActiveTool('reader');
        setActiveView('tool');
        window.location.hash = '#/tool/reader';
      }
    });
    const unsub = api.onOpenFile?.((f) => {
      if (f?.data) {
        setPendingFile({ name: f.name, data: new Uint8Array(f.data) });
        setActiveTool('reader');
        setActiveView('tool');
        window.location.hash = '#/tool/reader';
      }
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    if (themeFromUser) {
      try {
        localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
      } catch {
        // ignore storage failures
      }
    }
  }, [dark, themeFromUser]);

  const toggleTheme = () => {
    setThemeFromUser(true);
    setDark((d) => !d);
  };

  const checkUpdates = useCallback(async () => {
    const api = getElectronAPI();
    if (!api?.checkForUpdates) {
      setUpdateState({
        status: 'error',
        error: 'In-app update checks are available in the Folio desktop app. Use the release page to download the latest version.',
      });
      return;
    }
    setUpdateState({ status: 'checking' });
    try {
      const result = await api.checkForUpdates();
      if (!result.ok) {
        setUpdateState({ status: 'error', error: result.error || 'Could not check for updates.' });
        return;
      }
      setUpdateState({ status: 'done', result });
    } catch (err) {
      setUpdateState({
        status: 'error',
        error: err instanceof Error ? err.message : 'Could not check for updates.',
      });
    }
  }, []);

  const openUpdates = useCallback(() => {
    setUpdatesOpen(true);
    void checkUpdates();
  }, [checkUpdates]);

  useEffect(() => {
    const api = getElectronAPI();
    const unsub = api?.onOpenUpdates?.(() => openUpdates());
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [openUpdates]);

  const openExternal = (url: string) => {
    const api = getElectronAPI();
    if (api?.openRelease) {
      void api.openRelease(url);
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (activeView !== 'home') {
          setActiveView('home');
          window.location.hash = '#/';
        }
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView]);

  // Simple hash routing so links like #/tool/merge work cleanly on GitHub Pages & Electron
  useEffect(() => {
    const syncFromHash = () => {
      const h = window.location.hash;
      if (h === '#/workflows') {
        setActiveView('workflows');
      } else if (h.startsWith('#/tool/')) {
        const id = h.replace('#/tool/', '') as ToolId;
        if (id in TOOL_BY_ID) {
          setActiveTool(id);
          setActiveView('tool');
        }
      } else {
        setActiveView('home');
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const openTool = (id: ToolId) => {
    setActiveTool(id);
    setActiveView('tool');
    window.location.hash = `#/tool/${id}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goHome = (category?: ToolCategory | 'all') => {
    if (category) setSelectedCategory(category);
    setActiveView('home');
    window.location.hash = '#/';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openWorkflows = () => {
    setActiveView('workflows');
    window.location.hash = '#/workflows';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const logDone = (toolId: ToolId, fileName: string, summary: string) => {
    const next = addHistory({
      toolId,
      toolName: TOOL_BY_ID[toolId].name,
      fileName,
      summary,
    });
    setHistory(next);
  };

  const logWorkflow = (toolName: string, fileName: string, summary: string) => {
    const next = addHistory({ toolId: 'merge', toolName, fileName, summary });
    setHistory(next);
  };

  const renderTool = (id: ToolId) => {
    const onDone = (f: string, s: string) => logDone(id, f, s);
    switch (id) {
      case 'merge': return <MergeTool onDone={onDone} />;
      case 'split': return <SplitTool onDone={onDone} />;
      case 'remove-pages': return <PageGridTool mode="remove-pages" onDone={onDone} />;
      case 'extract-pages': return <PageGridTool mode="extract-pages" onDone={onDone} />;
      case 'organize': return <PageGridTool mode="organize" onDone={onDone} />;
      case 'rotate': return <PageGridTool mode="rotate" onDone={onDone} />;
      case 'scan': return <ScanTool onDone={onDone} />;
      case 'compress': return <CompressTool onDone={onDone} />;
      case 'repair': return <RepairTool onDone={onDone} />;
      case 'images-to-pdf': return <ImagesToPdfTool onDone={onDone} />;
      case 'word-to-pdf': return <OfficeToPdfTool mode="word" onDone={onDone} />;
      case 'excel-to-pdf': return <OfficeToPdfTool mode="excel" onDone={onDone} />;
      case 'pptx-to-pdf': return <PptxToPdfTool onDone={onDone} />;
      case 'html-to-pdf': return <OfficeToPdfTool mode="html" onDone={onDone} />;
      case 'url-to-pdf': return <UrlToPdfTool onDone={onDone} />;
      case 'pdf-to-jpg': return <PdfFromTool mode="jpg" onDone={onDone} />;
      case 'pdf-to-word': return <PdfFromTool mode="word" onDone={onDone} />;
      case 'pdf-to-excel': return <PdfFromTool mode="excel" onDone={onDone} />;
      case 'pdf-to-pptx': return <PdfFromTool mode="pptx" onDone={onDone} />;
      case 'pdf-to-markdown': return <PdfFromTool mode="markdown" onDone={onDone} />;
      case 'pdf-to-pdfa': return <PdfFromTool mode="pdfa" onDone={onDone} />;
      case 'edit': return <EditAnnotateTool onDone={onDone} />;
      case 'sign': return <SignTool onDone={onDone} />;
      case 'watermark': return <WatermarkTool onDone={onDone} />;
      case 'page-numbers': return <PageNumbersTool onDone={onDone} />;
      case 'crop': return <CropTool onDone={onDone} />;
      case 'forms': return <FormsTool onDone={onDone} />;
      case 'metadata': return <MetadataTool onDone={onDone} />;
      case 'protect': return <SecurityTool mode="protect" onDone={onDone} />;
      case 'unlock': return <SecurityTool mode="unlock" onDone={onDone} />;
      case 'redact': return <RedactTool onDone={onDone} />;
      case 'compare': return <CompareTool onDone={onDone} />;
      case 'ocr': return <OcrTool onDone={onDone} />;
      case 'translate': return <TranslateTool onDone={onDone} />;
      case 'summary': return <SummaryTool onDone={onDone} />;
      case 'n-up': return <NUpTool onDone={onDone} />;
      case 'grayscale': return <GrayscaleTool onDone={onDone} />;
      case 'reader': return <ReaderTool initialFile={pendingFile} />;
    }
  };

  const currentMeta = TOOL_BY_ID[activeTool];
  const activeCategoryMeta = CATEGORIES.find((c) => c.id === selectedCategory);
  const isDesktop = Boolean(getElectronAPI()?.isDesktop);

  const headerTitle =
    activeView === 'tool'
      ? currentMeta.name
      : activeView === 'workflows'
      ? 'Workflows'
      : selectedCategory === 'all'
      ? 'All Tools'
      : activeCategoryMeta?.label || 'All Tools';

  const brandMark = (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 3h8l4 4v14a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 21V4.5A1.5 1.5 0 0 1 6 3Z"
        className="fill-panel stroke-accent"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M14 3v3.5a1 1 0 0 0 1 1h3.5" className="stroke-accent" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 12.5h8M8 16h5.5" className="stroke-ink" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );

  const renderSidebarContent = (onNavigate?: () => void) => (
    <>
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-2.5 pb-4 pt-3">
        <div className="space-y-0.5">
          <button
            type="button"
            aria-current={activeView === 'home' && selectedCategory === 'all' ? 'page' : undefined}
            onClick={() => {
              goHome('all');
              onNavigate?.();
            }}
            className={`flex h-8 w-full items-center justify-between rounded-md px-2.5 text-[13px] transition-colors ${
              activeView === 'home' && selectedCategory === 'all'
                ? 'nav-active-rail bg-accent-soft font-medium text-ink'
                : 'text-ink-secondary hover:bg-hover hover:text-ink'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Wrench
                className={`h-3.5 w-3.5 ${
                  activeView === 'home' && selectedCategory === 'all' ? 'text-accent-ink' : 'text-ink-muted'
                }`}
              />
              All Tools
            </span>
            <span className="font-mono text-[11px] tabular-nums text-ink-muted">{TOOLS.length}</span>
          </button>

          <button
            type="button"
            aria-current={activeView === 'workflows' ? 'page' : undefined}
            onClick={() => {
              openWorkflows();
              onNavigate?.();
            }}
            className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors ${
              activeView === 'workflows'
                ? 'nav-active-rail bg-accent-soft font-medium text-ink'
                : 'text-ink-secondary hover:bg-hover hover:text-ink'
            }`}
          >
            <Workflow
              className={`h-3.5 w-3.5 ${activeView === 'workflows' ? 'text-accent-ink' : 'text-ink-muted'}`}
            />
            Workflows
          </button>

          <button
            type="button"
            onClick={() => {
              setHistoryOpen(true);
              onNavigate?.();
            }}
            className="flex h-8 w-full items-center justify-between rounded-md px-2.5 text-[13px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
          >
            <span className="flex items-center gap-2.5">
              <Clock className="h-3.5 w-3.5 text-ink-muted" />
              History
            </span>
            {history.length > 0 && (
              <span className="font-mono text-[11px] tabular-nums text-ink-muted">{history.length}</span>
            )}
          </button>
        </div>

        <div className="mb-1.5 mt-6 px-2.5 text-[11px] font-medium text-ink-muted">
          Categories
        </div>
        <div className="space-y-0.5">
          {CATEGORIES.map((cat) => {
            const count = TOOLS.filter((t) => t.category === cat.id).length;
            const active = activeView === 'home' && selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  goHome(cat.id);
                  onNavigate?.();
                }}
                className={`flex h-8 w-full items-center justify-between rounded-md px-2.5 text-[13px] transition-colors ${
                  active
                    ? 'nav-active-rail bg-accent-soft font-medium text-ink'
                    : 'text-ink-secondary hover:bg-hover hover:text-ink'
                }`}
              >
                <span className="truncate">{cat.label.replace(' PDF', '')}</span>
                <span className="font-mono text-[11px] tabular-nums text-ink-muted">{count}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="space-y-0.5 border-t border-line p-2.5">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
        >
          {dark ? <Sun className="h-3.5 w-3.5 text-ink-muted" /> : <Moon className="h-3.5 w-3.5 text-ink-muted" />}
          {dark ? 'Light Mode' : 'Dark Mode'}
        </button>
        <button
          type="button"
          onClick={openUpdates}
          className="flex h-8 w-full items-center justify-between rounded-md px-2.5 text-[13px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
        >
          <span className="flex items-center gap-2.5">
            <Info className="h-3.5 w-3.5 text-ink-muted" />
            About &amp; Updates
          </span>
          <span className="font-mono text-[10px] text-ink-muted">
            v{getElectronAPI()?.version || 'web'}
          </span>
        </button>
        {!isDesktop && (
          <a
            href="https://github.com/Ice54/PowerTools/releases"
            target="_blank"
            rel="noreferrer"
            className="flex h-8 w-full items-center justify-between rounded-md px-2.5 text-[13px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
          >
            <span>Desktop App</span>
            <ExternalLink className="h-3 w-3 text-ink-muted" />
          </a>
        )}
      </div>
    </>
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-ink">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-1.5 focus:text-xs focus:font-medium focus:text-on-accent"
      >
        Skip to content
      </a>

      {/* Quiet Two-Pane Sidebar (matching Cull & Husk) */}
      <aside className="hidden w-48 shrink-0 flex-col border-r border-line bg-chrome md:flex">
        <button
          type="button"
          onClick={() => goHome('all')}
          className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4 text-left transition-colors hover:bg-hover/60"
        >
          {brandMark}
          <span className="text-[14px] font-semibold tracking-tight text-ink">Folio</span>
        </button>
        {renderSidebarContent()}
      </aside>

      {/* Narrow / mobile slide-out navigation drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/55 backdrop-blur-xs md:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="flex h-full w-60 flex-col border-r border-line bg-chrome shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
              <button
                type="button"
                onClick={() => {
                  goHome('all');
                  setMobileNavOpen(false);
                }}
                className="flex items-center gap-2"
              >
                {brandMark}
                <span className="text-[14px] font-semibold tracking-tight text-ink">Folio</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-hover hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarContent(() => setMobileNavOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-canvas px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-panel text-ink-secondary hover:bg-hover hover:text-ink md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            {activeView === 'tool' && (
              <button
                type="button"
                onClick={() => goHome()}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-line-control hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}

            <h1 className="truncate text-[15px] font-semibold tracking-tight text-ink">
              {headerTitle}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="relative w-32 sm:w-60">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeView !== 'home') {
                    setActiveView('home');
                    window.location.hash = '#/';
                  }
                }}
                placeholder="Search…"
                aria-label="Search tools"
                className="h-8 w-full rounded-md border border-line bg-chrome pl-8 pr-8 text-xs text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-line-strong focus:bg-canvas sm:pr-14"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-line bg-panel px-1.5 py-0.5 font-mono text-[10px] text-ink-muted sm:inline">
                  Ctrl K
                </kbd>
              )}
            </div>

            <button
              type="button"
              onClick={openUpdates}
              aria-label="About and updates"
              title="About & Updates"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-hover hover:text-ink"
            >
              <Info className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={dark ? 'Light Mode' : 'Dark Mode'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-hover hover:text-ink"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </header>

        <main id="main-workspace" className="min-h-0 flex-1 overflow-y-auto">
          {activeView === 'home' && (
            <ToolGrid
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectTool={openTool}
              onOpenWorkflows={openWorkflows}
            />
          )}

          {activeView === 'workflows' && <WorkflowBuilder onLogHistory={logWorkflow} />}

          {activeView === 'tool' && (
            <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
              <div className="mb-6 flex items-center gap-3.5 border-b border-line pb-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-chrome text-ink-secondary">
                  <ToolIcon name={currentMeta.icon} className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold tracking-tight text-ink">
                    {currentMeta.name}
                  </h2>
                  <p className="text-[13px] text-ink-secondary">{currentMeta.shortDesc}</p>
                </div>
              </div>
              {renderTool(activeTool)}
            </div>
          )}
        </main>
      </div>

      {/* About & Updates modal */}
      {updatesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setUpdatesOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="folio-updates-title"
            className="w-full max-w-md rounded-lg border border-line bg-panel p-5 text-ink shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 id="folio-updates-title" className="text-[14px] font-semibold text-ink">
                  About &amp; Updates
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Folio desktop v{getElectronAPI()?.version || 'web preview'} · Husk · Folio · Cull suite
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUpdatesOpen(false)}
                aria-label="Close about and updates"
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-hover hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              {updateState.status === 'checking' && (
                <div className="flex items-center gap-2 rounded-md border border-line bg-chrome px-3 py-2.5 text-xs text-ink-secondary">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-ink-muted" />
                  Checking GitHub releases for updates…
                </div>
              )}

              {updateState.status === 'idle' && (
                <div className="rounded-md border border-line bg-chrome px-3 py-2.5 text-xs text-ink-secondary">
                  Check the PowerTools GitHub releases for a newer Folio build.
                </div>
              )}

              {updateState.status === 'error' && (
                <div className="rounded-md border border-danger-line bg-danger-soft px-3 py-2.5 text-xs text-danger-ink">
                  {updateState.error}
                </div>
              )}

              {updateState.status === 'done' && updateState.result && (
                <>
                  {updateState.result.updateAvailable ? (
                    <div className="rounded-md border border-accent-line bg-accent-soft px-3 py-2.5 text-xs text-accent-ink">
                      <div className="flex items-center gap-2 font-medium">
                        <Download className="h-3.5 w-3.5" />
                        Folio v{updateState.result.latestVersion} is available
                      </div>
                      <p className="mt-1 text-ink-secondary">
                        You are running v{updateState.result.currentVersion}.
                        {updateState.result.publishedAt
                          ? ` Published ${new Date(updateState.result.publishedAt).toLocaleDateString()}.`
                          : ''}
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-md border border-line bg-chrome px-3 py-2.5 text-xs text-ink-secondary">
                      <CheckCircle2 className="h-3.5 w-3.5 text-accent-ink" />
                      {updateState.result.message ||
                        `You are up to date (v${updateState.result.currentVersion}${
                          updateState.result.latestVersion
                            ? `, latest release v${updateState.result.latestVersion}`
                            : ''
                        }).`}
                    </div>
                  )}

                  {updateState.result.updateAvailable && updateState.result.notes && (
                    <pre className="max-h-32 overflow-auto whitespace-pre-wrap rounded-md border border-line bg-chrome p-3 text-[11px] leading-relaxed text-ink-muted">
                      {updateState.result.notes}
                    </pre>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {updateState.result.updateAvailable && updateState.result.downloadUrl && (
                      <button
                        type="button"
                        onClick={() => openExternal(updateState.result?.downloadUrl || RELEASES_URL)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-on-accent transition-colors hover:bg-accent-hover"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download installer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openExternal(updateState.result?.releaseUrl || RELEASES_URL)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-chrome px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-line-control hover:text-ink"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open release page
                    </button>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={() => openExternal(RELEASES_URL)}
                  className="text-[11px] text-ink-muted transition-colors hover:text-ink"
                >
                  All PowerTools releases
                </button>
                <button
                  type="button"
                  onClick={() => void checkUpdates()}
                  disabled={updateState.status === 'checking'}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-chrome px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-line-control hover:text-ink disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${updateState.status === 'checking' ? 'animate-spin' : ''}`}
                  />
                  Check for updates
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* History Drawer */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-sm flex-col border-l border-line bg-panel p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="text-[14px] font-semibold text-ink">History</h2>
                <p className="text-[11.5px] text-ink-muted">Stored locally in this browser.</p>
              </div>
              <button
                onClick={() => setHistoryOpen(false)}
                className="rounded-md p-1.5 text-ink-secondary hover:bg-hover hover:text-ink"
                aria-label="Close history"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {history.length === 0 ? (
              <div className="flex flex-1 items-center justify-center text-[13px] text-ink-muted">
                No tasks completed yet.
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-2 overflow-y-auto">
                  {history.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-md border border-line bg-chrome/60 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-medium text-ink">
                        <span>{h.toolName}</span>
                        <span className="tabular-nums text-[10.5px] font-normal text-ink-muted">
                          {new Date(h.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-ink-secondary">{h.fileName}</div>
                      <div className="mt-0.5 text-ink-muted">{h.summary}</div>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => {
                    clearHistory();
                    setHistory([]);
                  }}
                  className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-md border border-danger-line bg-danger-soft py-2 text-xs font-medium text-danger-ink transition hover:bg-danger/15"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear History
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
