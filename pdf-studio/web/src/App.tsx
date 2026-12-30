import React, { useEffect, useState } from 'react';
import { ArrowLeft, Trash2, X, Github, Heart } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { ToolGrid } from './components/ToolGrid';
import { ToolIcon } from './components/ToolIcon';
import { WorkflowBuilder } from './components/WorkflowBuilder';
import { TOOL_BY_ID } from './data/toolCatalog';
import { HistoryEntry, ToolCategory, ToolId } from './types/tools';
import { addHistory, clearHistory, getElectronAPI, loadHistory } from './lib/pdfUtils';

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

const THEME_KEY = 'powertools_pdf_studio_theme';

export default function App() {
  const [dark, setDark] = useState<boolean>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) return saved === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches || false;
  });
  const [activeView, setActiveView] = useState<'home' | 'tool' | 'workflows'>('home');
  const [activeTool, setActiveTool] = useState<ToolId>('merge');
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [pendingFile, setPendingFile] = useState<{ name: string; data: Uint8Array } | null>(null);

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
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  }, [dark]);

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

  const goHome = () => {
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

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onGoHome={goHome}
        onOpenWorkflows={openWorkflows}
        onOpenHistory={() => setHistoryOpen(true)}
        activeView={activeView}
      />

      <main className="flex-1">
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
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            <button
              onClick={goHome}
              className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-rose-600"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to all tools
            </button>
            <div className="mb-6 flex items-center gap-4">
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${currentMeta.accent}`}>
                <ToolIcon name={currentMeta.icon} className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {currentMeta.name}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">{currentMeta.shortDesc}</p>
              </div>
            </div>
            {renderTool(activeTool)}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-slate-200/80 bg-white/60 py-6 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-1.5">
            <span>Built with</span>
            <Heart className="h-3.5 w-3.5 text-rose-500" />
            <span>for <strong>PowerTools</strong> — 100% client-side, zero login, zero task limits.</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="../" className="hover:text-rose-600">PowerTools Hub</a>
            <a
              href="https://github.com/Ice54/PowerTools"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-rose-600"
            >
              <Github className="h-3.5 w-3.5" /> Source Code
            </a>
            <a
              href="https://github.com/Ice54/PowerTools/releases"
              target="_blank"
              rel="noreferrer"
              className="hover:text-rose-600"
            >
              Desktop Releases
            </a>
          </div>
        </div>
      </footer>

      {/* History Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs" onClick={() => setHistoryOpen(false)}>
          <div
            className="flex h-full w-full max-w-md flex-col bg-white p-6 shadow-2xl dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Local Task History</h2>
                <p className="text-xs text-slate-500">Stored strictly in your browser — never synced.</p>
              </div>
              <button onClick={() => setHistoryOpen(false)} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="h-4 w-4" />
              </button>
            </div>
            {history.length === 0 ? (
              <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
                No tasks completed yet.
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-2.5 overflow-auto">
                  {history.map((h) => (
                    <div key={h.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                      <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                        <span>{h.toolName}</span>
                        <span className="text-[10px] font-normal text-slate-400">
                          {new Date(h.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate font-medium text-slate-600 dark:text-slate-300">{h.fileName}</div>
                      <div className="mt-0.5 text-slate-500">{h.summary}</div>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => {
                    clearHistory();
                    setHistory([]);
                  }}
                  className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/40"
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

