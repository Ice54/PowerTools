export type AIProvider = 'gemini' | 'openai' | 'custom';

export interface AIConfig {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl: string; // used for 'custom' (e.g. Ollama http://localhost:11434/v1)
}

const AI_CONFIG_KEY = 'powertools_pdf_studio_byok_ai_v1';

export const DEFAULT_AI_CONFIG: AIConfig = {
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-2.5-flash',
  baseUrl: 'http://localhost:11434/v1',
};

export function loadAIConfig(): AIConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_AI_CONFIG };
    return { ...DEFAULT_AI_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_AI_CONFIG };
  }
}

export function saveAIConfig(cfg: AIConfig): void {
  try {
    localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export function clearAIConfig(): void {
  try {
    localStorage.removeItem(AI_CONFIG_KEY);
  } catch {
    // ignore
  }
}

export function isAIConfigured(cfg: AIConfig): boolean {
  if (cfg.provider === 'custom') return Boolean(cfg.baseUrl.trim() && cfg.model.trim());
  return Boolean(cfg.apiKey.trim());
}

/**
 * Calls the user's chosen LLM provider directly from the browser (zero server on our side).
 */
export async function callBYOK(
  cfg: AIConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  if (!isAIConfigured(cfg)) {
    throw new Error('Configure your own API key (or local Ollama endpoint) in AI Settings first.');
  }

  if (cfg.provider === 'gemini') {
    const model = cfg.model.trim() || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(cfg.apiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.2 },
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 220)}`);
    }
    const json = await res.json();
    const out = json?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text || '')
      .join('')
      .trim();
    if (!out) throw new Error('Gemini returned an empty response.');
    return out;
  }

  // OpenAI or Custom OpenAI-compatible (Ollama, LM Studio, Groq, OpenRouter, etc.)
  const base =
    cfg.provider === 'openai'
      ? 'https://api.openai.com/v1'
      : cfg.baseUrl.trim().replace(/\/+$/, '');
  const model =
    cfg.model.trim() || (cfg.provider === 'openai' ? 'gpt-4o-mini' : 'llama3.2');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.apiKey.trim()) {
    headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;
  }

  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`AI endpoint error (${res.status}): ${errText.slice(0, 220)}`);
  }
  const json = await res.json();
  const out = json?.choices?.[0]?.message?.content?.trim();
  if (!out) throw new Error('AI endpoint returned an empty response.');
  return out;
}

export async function aiSummarizeDocument(cfg: AIConfig, text: string): Promise<string> {
  const trimmed = text.slice(0, 48000);
  return callBYOK(
    cfg,
    'You are a precise document analyst. Produce clear, structured Markdown summaries with: Executive Summary, Key Points (bullets), Action Items / Dates (if any), and Conclusions.',
    `Summarize the following PDF text thoroughly and accurately:\n\n${trimmed}`
  );
}

export async function aiAskDocument(
  cfg: AIConfig,
  documentText: string,
  question: string,
  history: { role: 'user' | 'assistant'; content: string }[]
): Promise<string> {
  const context = documentText.slice(0, 44000);
  const convo = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n');
  return callBYOK(
    cfg,
    'Answer strictly based on the provided PDF document text. Cite page numbers like [Page X] whenever possible. If the answer is not in the document, say so clearly.',
    `DOCUMENT TEXT:\n${context}\n\n${convo ? `PRIOR CONVERSATION:\n${convo}\n\n` : ''}USER QUESTION: ${question}`
  );
}

export async function aiTranslateText(
  cfg: AIConfig,
  pageText: string,
  targetLanguage: string
): Promise<string> {
  if (!pageText.trim()) return '';
  return callBYOK(
    cfg,
    `Translate the user's document text accurately into ${targetLanguage}. Preserve paragraph breaks, bullet lists, headings, numbers, and proper nouns. Output ONLY the translated text with no preamble or commentary.`,
    pageText
  );
}

