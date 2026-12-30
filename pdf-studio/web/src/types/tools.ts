export type ToolCategory =
  | 'organize'
  | 'optimize'
  | 'convert-to'
  | 'convert-from'
  | 'edit-sign'
  | 'security-smart';

export type ToolId =
  | 'merge'
  | 'split'
  | 'remove-pages'
  | 'extract-pages'
  | 'organize'
  | 'scan'
  | 'compress'
  | 'repair'
  | 'images-to-pdf'
  | 'word-to-pdf'
  | 'excel-to-pdf'
  | 'pptx-to-pdf'
  | 'html-to-pdf'
  | 'url-to-pdf'
  | 'pdf-to-jpg'
  | 'pdf-to-word'
  | 'pdf-to-excel'
  | 'pdf-to-pptx'
  | 'pdf-to-markdown'
  | 'pdf-to-pdfa'
  | 'edit'
  | 'sign'
  | 'watermark'
  | 'rotate'
  | 'page-numbers'
  | 'crop'
  | 'forms'
  | 'metadata'
  | 'protect'
  | 'unlock'
  | 'redact'
  | 'compare'
  | 'ocr'
  | 'translate'
  | 'summary'
  | 'n-up'
  | 'grayscale'
  | 'reader';

export interface ToolDefinition {
  id: ToolId;
  name: string;
  shortDesc: string;
  category: ToolCategory;
  icon: string;
  accent: string; // Tailwind bg class for icon badge
  badge?: string;
  keywords: string[];
  batch?: boolean;
  offlineReady: boolean;
}

export interface CategoryMeta {
  id: ToolCategory;
  label: string;
  description: string;
  color: string;
}

export interface HistoryEntry {
  id: string;
  toolId: ToolId;
  toolName: string;
  fileName: string;
  timestamp: number;
  summary: string;
}

export interface WorkflowStep {
  id: string;
  type:
    | 'merge'
    | 'rotate'
    | 'watermark'
    | 'page-numbers'
    | 'compress'
    | 'metadata'
    | 'protect';
  config: Record<string, string | number | boolean>;
}

export interface SavedWorkflow {
  id: string;
  name: string;
  steps: WorkflowStep[];
  createdAt: number;
}

