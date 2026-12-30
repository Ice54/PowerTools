import React, { useState } from 'react';
import { KeyRound, CheckCircle2, Trash2, Eye, EyeOff, Server } from 'lucide-react';
import {
  AIConfig,
  AIProvider,
  clearAIConfig,
  isAIConfigured,
  saveAIConfig,
} from '../lib/aiClient';

interface AISettingsPanelProps {
  config: AIConfig;
  onChange: (cfg: AIConfig) => void;
  compact?: boolean;
}

const PROVIDER_DEFAULTS: Record<AIProvider, { model: string; placeholder: string; hint: string }> = {
  gemini: {
    model: 'gemini-2.5-flash',
    placeholder: 'AIza...',
    hint: 'Get a free API key from Google AI Studio (aistudio.google.com). Stored strictly in your browser.',
  },
  openai: {
    model: 'gpt-4o-mini',
    placeholder: 'sk-...',
    hint: 'Called directly from your browser to api.openai.com. Stored strictly in your browser.',
  },
  custom: {
    model: 'llama3.2',
    placeholder: 'Optional bearer token',
    hint: 'Works with local Ollama (http://localhost:11434/v1), LM Studio, Groq, OpenRouter, or any OpenAI-compatible server.',
  },
};

export const AISettingsPanel: React.FC<AISettingsPanelProps> = ({
  config,
  onChange,
  compact = false,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const configured = isAIConfigured(config);

  const switchProvider = (provider: AIProvider) => {
    const next: AIConfig = {
      ...config,
      provider,
      model: PROVIDER_DEFAULTS[provider].model,
    };
    onChange(next);
  };

  const handleSave = () => {
    saveAIConfig(config);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleClear = () => {
    clearAIConfig();
    onChange({
      provider: 'gemini',
      apiKey: '',
      model: 'gemini-2.5-flash',
      baseUrl: 'http://localhost:11434/v1',
    });
  };

  return (
    <div className={`rounded-2xl border border-indigo-200 bg-indigo-50/50 ${compact ? 'p-4' : 'p-5'} dark:border-indigo-900/70 dark:bg-indigo-950/25`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-indigo-900 dark:text-indigo-200">
          <KeyRound className="h-4 w-4" />
          Optional BYOK AI Settings (Zero Server — Your Key Stays Local)
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            configured
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
              : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {configured ? `Ready (${config.provider})` : 'Not Configured'}
        </span>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {([
          { id: 'gemini', label: 'Google Gemini' },
          { id: 'openai', label: 'OpenAI' },
          { id: 'custom', label: 'Ollama / Custom' },
        ] as { id: AIProvider; label: string }[]).map((p) => (
          <button
            key={p.id}
            onClick={() => switchProvider(p.id)}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              config.provider === p.id
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            {p.id === 'custom' && <Server className="h-3 w-3" />}
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-xs">
          <span className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
            {config.provider === 'custom' ? 'API Key (optional for Ollama)' : 'API Key'}
          </span>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={config.apiKey}
              onChange={(e) => onChange({ ...config, apiKey: e.target.value })}
              placeholder={PROVIDER_DEFAULTS[config.provider].placeholder}
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-9 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </label>

        <label className="text-xs">
          <span className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Model</span>
          <input
            value={config.model}
            onChange={(e) => onChange({ ...config, model: e.target.value })}
            placeholder={PROVIDER_DEFAULTS[config.provider].model}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
          />
        </label>

        {config.provider === 'custom' && (
          <label className="text-xs sm:col-span-2">
            <span className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
              OpenAI-Compatible Base URL
            </span>
            <input
              value={config.baseUrl}
              onChange={(e) => onChange({ ...config, baseUrl: e.target.value })}
              placeholder="http://localhost:11434/v1"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
        )}
      </div>

      <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
        {PROVIDER_DEFAULTS[config.provider].hint}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {savedFlag ? 'Saved Locally!' : 'Save Key Locally'}
        </button>
        {configured && (
          <button
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear Key
          </button>
        )}
      </div>
    </div>
  );
};

