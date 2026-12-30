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
  subtitle = 'Processed locally — files never leave your device.',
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
      className={`group cursor-pointer rounded-xl border border-dashed text-center transition-colors ${
        compact ? 'px-5 py-6' : 'px-8 py-14'
      } ${
        dragging
          ? 'border-accent bg-accent-soft'
          : 'border-line-control bg-panel hover:border-line-strong hover:bg-hover/40'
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
      <div className="mx-auto flex max-w-md flex-col items-center gap-2.5">
        <div
          className={`flex items-center justify-center rounded-lg border border-line bg-chrome text-ink-secondary transition-colors group-hover:text-ink ${
            compact ? 'h-10 w-10' : 'h-12 w-12'
          }`}
        >
          {compact ? <FileText className="h-5 w-5" /> : <UploadCloud className="h-6 w-6" />}
        </div>
        <h3 className={`${compact ? 'text-sm' : 'text-base'} font-semibold text-ink`}>
          {title}
        </h3>
        <p className="text-xs text-ink-muted">{subtitle}</p>
        <button
          type="button"
          className="mt-1.5 inline-flex h-8 items-center gap-2 rounded-md bg-accent px-4 text-xs font-medium text-on-accent transition-colors hover:bg-accent-hover"
        >
          {buttonLabel}
        </button>
      </div>
    </div>
  );
};
