import { WorkflowStep } from '../types/tools';
import {
  mergePdfs,
  rotatePdf,
  watermarkPdf,
  addPageNumbers,
  compressPdf,
  updatePdfMetadata,
  protectPdf,
  CompressionLevel,
  WatermarkPosition,
  PageNumberOptions,
} from './pdfEngine';

export async function runWorkflowPipeline(
  inputFiles: Uint8Array[],
  steps: WorkflowStep[],
  onProgress?: (pct: number, status: string) => void
): Promise<Uint8Array> {
  if (!inputFiles.length) throw new Error('Upload at least one PDF file.');
  onProgress?.(5, 'Preparing files...');
  let current = inputFiles.length > 1 ? await mergePdfs(inputFiles) : inputFiles[0];

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const basePct = Math.round(((i + 0.2) / Math.max(1, steps.length)) * 90) + 5;
    onProgress?.(basePct, `Step ${i + 1}/${steps.length}: ${step.type}...`);

    if (step.type === 'rotate') {
      current = await rotatePdf(
        current,
        Number(step.config.angle || 90),
        (String(step.config.target || 'all') as 'all' | 'portrait' | 'landscape')
      );
    } else if (step.type === 'watermark') {
      current = await watermarkPdf(current, {
        kind: 'text',
        text: String(step.config.text || 'CONFIDENTIAL'),
        fontSize: Number(step.config.fontSize || 42),
        color: String(step.config.color || '#dc2626'),
        opacity: Number(step.config.opacity || 0.25),
        rotation: Number(step.config.rotation || 45),
        position: String(step.config.position || 'center') as WatermarkPosition,
        layer: 'over',
        fromPage: 1,
        toPage: 99999,
      });
    } else if (step.type === 'page-numbers') {
      current = await addPageNumbers(current, {
        position: String(step.config.position || 'bottom-center') as PageNumberOptions['position'],
        facingPages: Boolean(step.config.facingPages),
        skipCover: Boolean(step.config.skipCover),
        startNumber: Number(step.config.startNumber || 1),
        margin: 'recommended',
        format: String(step.config.format || 'n-of-total') as PageNumberOptions['format'],
        fontSize: Number(step.config.fontSize || 10),
        color: String(step.config.color || '#334155'),
      });
    } else if (step.type === 'compress') {
      const res = await compressPdf(
        current,
        String(step.config.level || 'recommended') as CompressionLevel
      );
      current = res.bytes;
    } else if (step.type === 'metadata') {
      current = await updatePdfMetadata(current, {
        title: step.config.title ? String(step.config.title) : undefined,
        author: step.config.author ? String(step.config.author) : undefined,
      });
    } else if (step.type === 'protect') {
      const pw = String(step.config.password || '');
      if (pw) {
        current = await protectPdf(current, {
          userPassword: pw,
          ownerPassword: pw,
          allowPrinting: true,
          allowCopying: false,
          allowModifying: false,
          allowAnnotating: false,
        });
      }
    }
  }
  onProgress?.(100, 'Workflow complete');
  return current;
}
