import fs from 'fs/promises';
import path from 'path';
import mammoth from 'mammoth';
import { parse } from 'csv-parse/sync';

export async function extractText(filePath, fileType) {
  if (fileType === 'txt' || fileType === 'md') return fs.readFile(filePath, 'utf8');
  if (fileType === 'csv') {
    const rows = parse(await fs.readFile(filePath, 'utf8'), { relax_column_count: true, skip_empty_lines: true });
    return rows.map((row) => row.join(' | ')).join('\n');
  }
  if (fileType === 'docx') return (await mammoth.extractRawText({ path: filePath })).value;
  if (fileType === 'pdf') {
    const { PDFParse } = await import('pdf-parse');
    const parser = new PDFParse({ data: await fs.readFile(filePath) });
    let extracted = '';
    try { extracted = (await parser.getText()).text; } finally { await parser.destroy(); }
    if (!isPdfTextLowQuality(cleanText(extracted, 'pdf'))) return extracted;
    try { return await extractPdfWithOcr(filePath); } catch (error) { throw new Error(`PDF has no usable text layer and OCR failed: ${error.message}`); }
  }
  if (fileType === 'image') throw new Error('Image OCR is not configured yet. Install and configure the OCR service before uploading images.');
  throw new Error(`Unsupported file type: ${path.extname(filePath)}`);
}

async function extractPdfWithOcr(filePath) {
  const [{ getDocument }, { createCanvas }, { createWorker }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('@napi-rs/canvas'),
    import('tesseract.js')
  ]);
  const pdf = await getDocument({ data: new Uint8Array(await fs.readFile(filePath)), useWorkerFetch: false }).promise;
  const worker = await createWorker('eng');
  try {
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber); const viewport = page.getViewport({ scale: 1.8 });
      const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height)); const context = canvas.getContext('2d');
      await page.render({ canvasContext: context, viewport }).promise;
      const result = await worker.recognize(canvas.toBuffer('image/png'));
      pages.push(result.data.text);
      page.cleanup();
    }
    return pages.join('\n\n');
  } finally { await worker.terminate(); await pdf.destroy(); }
}

const pageMetadataPattern = /^\s*(?:(?:page\s*)?\d+\s*(?:of|\/)\s*\d+|page\s+\d+(?:\s+of\s+\d+)?)\s*(?:[|·—-].*)?$/i;

export function cleanPdfText(text) {
  const withoutInlinePageMarkers = (text || '').replace(/\b(?:page\s*)?\d+\s*(?:of|\/)\s*\d+\b/gi, ' ');
  const lines = withoutInlinePageMarkers.replace(/\r/g, '').replace(/\f/g, '\n').split('\n').map((line) => line.trim()).filter(Boolean);
  const frequencies = new Map();
  for (const line of lines) {
    const key = line.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
    if (key && line.length <= 100) frequencies.set(key, (frequencies.get(key) || 0) + 1);
  }
  return lines.filter((line) => {
    if (/^\d{1,4}$/.test(line) || pageMetadataPattern.test(line)) return false;
    const key = line.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
    // Repeated short lines are generally page headers, footers, or confidentiality labels.
    return !(line.length <= 100 && frequencies.get(key) >= 2);
  }).join('\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
}

export function isPdfTextLowQuality(text) {
  const lines = (text || '').replace(/\r/g, '').split('\n').map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return true;
  const metadataLines = lines.filter((line) => /^\d{1,4}$/.test(line) || pageMetadataPattern.test(line));
  const letters = (text.match(/[a-z]/gi) || []).length;
  return metadataLines.length >= Math.max(3, Math.ceil(lines.length * 0.12)) || letters < Math.max(30, text.length * 0.2);
}

export function isMeaningfulText(text, fileType = '') {
  const normalized = (text || '').replace(/\s+/g, ' ').trim();
  const words = normalized.match(/[a-z]{3,}/gi) || [];
  return normalized.length >= 80 && words.length >= 12 && (fileType !== 'pdf' || !isPdfTextLowQuality(normalized));
}

export function cleanText(text, fileType = '') {
  const source = fileType === 'pdf' ? cleanPdfText(text) : text;
  return source.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
}
export function summarizeText(text) { return text.split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 3).join(' '); }
export function chunkText(text, targetSize = 1200, overlap = 200) {
  const paragraphs = text.split(/\n\s*\n/).filter(Boolean); const chunks = []; let buffer = '';
  for (const paragraph of paragraphs) {
    if (buffer && buffer.length + paragraph.length + 2 > targetSize) { chunks.push(buffer); buffer = buffer.slice(-overlap) + '\n\n' + paragraph; }
    else buffer += `${buffer ? '\n\n' : ''}${paragraph}`;
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}
