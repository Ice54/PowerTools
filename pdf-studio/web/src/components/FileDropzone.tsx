import React, { useRef, useState } from 'react';
import { UploadCloud, FileText } from 'lucide-react';

interface FileDropzoneProps {
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  title?: string;
  subtitle?: string;
  buttonLabel?: string;
  compact?: boolean;
}

export const FileDropzone: React.FC<FileDropzoneProps> = ({
  accept = 'application/pdf,.pdf',
  multiple = false,
  onFiles,
  title = 'Drop your file here',
  subtitle = 'Processed 100% locally in your browser — never uploaded anywhere.',
  buttonLabel = 'Select file',
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const list = Array.from(e.dataTransfer.files || []);
    if (list.length) onFiles(multiple ? list : [list[0]]);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      className={`group cursor-pointer rounded-2xl border-2 border-dashed transition-all ${
        compact ? 'px-5 py-6' : 'px-8 py-14'
      } text-center ${
        dragging
          ? 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/30 scale-[1.01]'
          : 'border-slate-300 bg-white hover:border-rose-400 hover:bg-rose-50/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-rose-500/70 dark:hover:bg-slate-900/80'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files || []);
          if (list.length) onFiles(multiple ? list : [list[0]]);
          e.target.value = '';
        }}
      />
      <div className="mx-auto flex max-w-md flex-col items-center gap-3">
        <div
          className={`flex items-center justify-center rounded-2xl transition-transform group-hover:scale-105 ${
            compact ? 'h-12 w-12' : 'h-16 w-16'
          } bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400`}
        >
          {compact ? <FileText className="h-6 w-6" /> : <UploadCloud className="h-8 w-8" />}
        </div>
        <h3 className={`${compact ? 'text-base' : 'text-xl'} font-semibold text-slate-900 dark:text-white`}>
          {title}
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        <button
          type="button"
          className="mt-1 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 active:scale-[0.98]"
        >
          {buttonLabel}
        </button>
      </div>
    </div>
  );
};
