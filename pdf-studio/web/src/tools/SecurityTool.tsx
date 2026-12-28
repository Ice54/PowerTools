import React, { useState } from 'react';
import { Lock, Unlock, Loader2, CheckCircle2 } from 'lucide-react';
import { FileDropzone } from '../components/FileDropzone';
import { protectPdf, unlockPdf } from '../lib/pdfEngine';
import { downloadBytes, formatBytes, readFileAsUint8Array, stripExtension } from '../lib/pdfUtils';

export const SecurityTool: React.FC<{
  mode: 'protect' | 'unlock';
  onDone: (fileName: string, summary: string) => void;
}> = ({ mode, onDone }) => {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(false);
  const [allowModifying, setAllowModifying] = useState(false);
  const [allowAnnotating, setAllowAnnotating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleRun = async () => {
    if (!file) return;
    if (!password) return setError('Please enter a password.');
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const data = await readFileAsUint8Array(file);
      const base = stripExtension(file.name);
      if (mode === 'protect') {
        const out = await protectPdf(data, {
          userPassword: password,
          ownerPassword: ownerPassword || password,
          allowPrinting,
          allowCopying,
          allowModifying,
          allowAnnotating,
        });
        const name = `${base}_protected.pdf`;
        downloadBytes(out, name);
        const summary = `Encrypted with AES-256 (${formatBytes(out.byteLength)})`;
        setMsg(summary);
        onDone(name, summary);
      } else {
        const out = await unlockPdf(data, password);
        const name = `${base}_unlocked.pdf`;
        downloadBytes(out, name);
        const summary = `Unlocked PDF successfully (${formatBytes(out.byteLength)})`;
        setMsg(summary);
        onDone(name, summary);
      }
    } catch (e) {
      setError(
        mode === 'unlock'
          ? 'Incorrect password or unsupported encryption scheme.'
          : (e as Error).message || 'Encryption failed.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        compact={Boolean(file)}
        onFiles={(list) => {
          setFile(list[0]);
          setMsg('');
          setError('');
        }}
        title={
          file
            ? `${file.name} (${formatBytes(file.size)})`
            : mode === 'protect'
            ? 'Select a PDF to encrypt with AES-256'
            : 'Select a password-protected PDF to unlock'
        }
        subtitle="Real client-side AES-256 encryption/decryption. Your password never leaves your computer."
        buttonLabel="Choose PDF"
      />

      {file && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-xs">
              <span className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                {mode === 'protect' ? 'Open Password (required)' : 'Current Password'}
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            {mode === 'protect' && (
              <label className="text-xs">
                <span className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Owner Password (optional)
                </span>
                <input
                  type="password"
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="Defaults to Open Password"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            )}
          </div>

          {mode === 'protect' && (
            <div className="flex flex-wrap gap-5 text-xs font-medium">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={allowPrinting} onChange={(e) => setAllowPrinting(e.target.checked)} className="accent-indigo-600" />
                Allow printing
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={allowCopying} onChange={(e) => setAllowCopying(e.target.checked)} className="accent-indigo-600" />
                Allow copying text
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={allowModifying} onChange={(e) => setAllowModifying(e.target.checked)} className="accent-indigo-600" />
                Allow modifying
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={allowAnnotating} onChange={(e) => setAllowAnnotating(e.target.checked)} className="accent-indigo-600" />
                Allow annotations/forms
              </label>
            </div>
          )}

          <button
            disabled={busy || !password}
            onClick={handleRun}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === 'protect' ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
            {mode === 'protect' ? 'Encrypt & Download PDF' : 'Unlock & Download PDF'}
          </button>
        </div>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{error}</p>}
      {msg && (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> {msg}
        </p>
      )}
    </div>
  );
};
