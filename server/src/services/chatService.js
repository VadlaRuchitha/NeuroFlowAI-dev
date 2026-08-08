import { env } from '../config/env.js';

const STOP_WORDS = new Set(['a', 'an', 'and', 'are', 'about', 'be', 'can', 'could', 'do', 'does', 'for', 'from', 'give', 'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on', 'please', 'the', 'this', 'to', 'what', 'when', 'where', 'which', 'who', 'with', 'would', 'you']);
const SUPPORTED_EXTENSIONS = /\.(pdf|docx|txt|md|csv|png|jpg|jpeg|webp)\b/gi;
const clip = (text, length = 520) => (text || '').replace(/\s+/g, ' ').trim().slice(0, length);
const normalizeFilename = (value) => (value || '').toLowerCase().replace(/["'`]/g, '').replace(/\s+/g, ' ').trim();
const sentencesFor = (document) => (document.extractedText || document.summary || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).map((text) => text.trim()).filter((text) => text.length > 15);
const keywordsFor = (question) => [...new Set(question.toLowerCase().match(/[a-z][a-z0-9.+#-]{2,}/g) || [])].filter((word) => !STOP_WORDS.has(word));

function relevantEvidence(question, documents, limit = 6) {
  const keywords = keywordsFor(question);
  return documents.flatMap((document) => sentencesFor(document).map((text) => ({ document, text, score: keywords.reduce((score, keyword) => score + (text.toLowerCase().includes(keyword) ? 2 : 0), 0) + Math.min(text.length / 500, 0.3) }))).sort((a, b) => b.score - a.score).slice(0, limit);
}

function citationsFor(evidence) {
  const seen = new Set();
  return evidence.filter(({ document }) => !seen.has(document.id) && seen.add(document.id)).slice(0, 5).map(({ document, text, score }) => ({ documentId: document.id, documentName: document.originalName, snippet: clip(text, 240), score: Number(score.toFixed(2)) }));
}

export function findReferencedDocuments(message, documents) {
  const normalizedMessage = normalizeFilename(message);
  const extensionCount = (message.match(SUPPORTED_EXTENSIONS) || []).length;
  const matches = documents.filter((document) => {
    const filename = normalizeFilename(document.originalName);
    return filename && normalizedMessage.includes(filename);
  }).sort((a, b) => normalizeFilename(b.originalName).length - normalizeFilename(a.originalName).length);
  return { explicitFilename: extensionCount > 0, requestedCount: extensionCount, documents: matches };
}

export function isCompareRequest(message) { return /\b(compare|contrast|differences?|similarities?)\b/i.test(message); }

export function isChunkCountRequest(message) { return /\b(how many|number of|count|list|show)\b.*\bchunks?\b|\bchunks?\b.*\b(each|per|documents?|files?|uploaded)\b/i.test(message); }

export function createChunkCountReply(documents) {
  if (!documents.length) return { content: 'There are no uploaded documents in this workspace.', citations: [] };
  return { content: `Chunk counts by uploaded document:\n${documents.map((document) => `- ${document.originalName}: ${document.chunkCount || 0} chunk${document.chunkCount === 1 ? '' : 's'} (${document.retrievalStatus || 'unavailable'})`).join('\n')}`, citations: documents.map((document) => ({ documentId: document.id, documentName: document.originalName, snippet: `${document.chunkCount || 0} chunks; ${document.retrievalStatus || 'unavailable'}`, score: 1 })) };
}

function deterministicAnswer(question, documents) {
  const lower = question.toLowerCase();
  const evidence = relevantEvidence(question, documents);
  const summaryEvidence = relevantEvidence('', documents, 5);
  const selected = evidence.length ? evidence : summaryEvidence;
  const prefix = documents.length === 1 ? `From ${documents[0].originalName}: ` : `From ${documents.length} selected documents: `;
  if (!selected.length) return { content: `No meaningful text could be extracted from ${documents.map((document) => document.originalName).join(', ')}.`, citations: [] };
  if (/\b(key points?|main points?|highlights?|takeaways?)\b/.test(lower)) return { content: `${prefix}\n${selected.slice(0, 5).map(({ text }) => `- ${clip(text, 240)}`).join('\n')}`, citations: citationsFor(selected) };
  if (/\b(objective|objectives|goal|goals|purpose|aim|mission|scope)\b/.test(lower)) {
    const objectives = selected.filter(({ text }) => /\b(objective|goal|purpose|aim|mission|scope|build|deliver)\b/i.test(text));
    const output = objectives.length ? objectives : selected;
    return { content: `${prefix}\n${output.slice(0, 5).map(({ text }) => `- ${clip(text, 250)}`).join('\n')}`, citations: citationsFor(output) };
  }
  if (/\b(technolog|tech stack|framework|language|tools?|libraries?)\b/.test(lower)) {
    const technologies = selected.filter(({ text }) => /\b(react|vite|tailwind|javascript|node|express|mongodb|mongoose|ollama|python|docker|kubernetes|postgres|redis|graphql|api|llm|ai)\b/i.test(text));
    const output = technologies.length ? technologies : selected;
    return { content: `${prefix}\n${output.slice(0, 5).map(({ text }) => `- ${clip(text, 250)}`).join('\n')}`, citations: citationsFor(output) };
  }
  if (/\bauthor\b|\bwritten by\b|\bwho wrote\b/.test(lower)) {
    const author = documents.map((document) => ({ document, match: (document.extractedText || '').match(/(?:^|\n)\s*(?:author|written by|by)\s*[:\-]?\s*([^\n.,]{2,100})/i) })).find(({ match }) => match);
    if (author) return { content: `${author.document.originalName} identifies the author as ${author.match[1].trim()}.`, citations: citationsFor([{ document: author.document, text: `Author: ${author.match[1].trim()}`, score: 1 }]) };
  }
  if (/\b(summari[sz]e|summary|overview|brief)\b/.test(lower)) return { content: `${prefix}${summaryEvidence.slice(0, 4).map(({ text }) => clip(text, 300)).join(' ')}`, citations: citationsFor(summaryEvidence) };
  return { content: `${prefix}${selected.slice(0, 3).map(({ text }) => clip(text, 300)).join(' ')}`, citations: citationsFor(selected) };
}

export function createWorkspaceAwareReply(message, workspace, documents) {
  const question = message.toLowerCase();
  const first = /\b(first|earliest|oldest)\b.*\b(uploaded|added)\b|\b(document|file)\b.*\b(uploaded|added)\b.*\b(first|earliest|oldest)\b/.test(question);
  const last = /\b(last|latest|most recent|newest)\b.*\b(uploaded|added)\b|\b(document|file)\b.*\b(uploaded|added)\b.*\b(last|latest|most recent|newest)\b/.test(question);
  const count = /\b(how many|number of|count)\b.*\b(documents?|files?|uploads?)\b|\b(documents?|files?)\b.*\b(how many|count)\b/.test(question);
  const list = /\b(name|list|show|what|which)\b.*\b(documents?|docs?|files?|uploads?|pdfs?|docx|csvs?|markdown|md|images?)\b|\bwhat files\b|\bwhat documents\b|\bwhich documents?\b/.test(question);
  if (!first && !last && !count && !list) return null;
  if (!documents.length) return { content: 'There are no uploaded documents in this workspace.', citations: [] };
  if (first || last) {
    const ordered = [...documents].sort((a, b) => new Date(a.uploadedAt || a.createdAt || 0) - new Date(b.uploadedAt || b.createdAt || 0));
    const document = first ? ordered[0] : ordered.at(-1); const timestamp = document.uploadedAt || document.createdAt;
    return { content: `The ${first ? 'first' : 'last'} uploaded document is ${document.originalName}, uploaded at ${timestamp ? new Date(timestamp).toISOString() : 'an unknown time'}.`, citations: [{ documentId: document.id, documentName: document.originalName, snippet: `Uploaded at ${timestamp || 'unknown time'}`, score: 1 }] };
  }
  const requestedType = /\bpdfs?\b/.test(question) ? 'pdf' : /\bdocx\b/.test(question) ? 'docx' : /\bcsvs?\b/.test(question) ? 'csv' : /\b(markdown|\.md|\bmd\b)\b/.test(question) ? 'md' : null;
  const listed = requestedType ? documents.filter((document) => document.fileType === requestedType) : documents;
  if (count) return { content: `This workspace contains ${documents.length} uploaded document${documents.length === 1 ? '' : 's'}: ${documents.filter((document) => document.status === 'ready').length} ready, ${documents.filter((document) => document.status === 'processing').length} processing, and ${documents.filter((document) => document.status === 'failed').length} failed.`, citations: listed.map((document) => ({ documentId: document.id, documentName: document.originalName, snippet: document.status || 'uploaded', score: 1 })) };
  if (!listed.length) return { content: `There are no uploaded ${requestedType.toUpperCase()} files in ${workspace.name}.`, citations: [] };
  return { content: `Files in ${workspace.name}:\n${listed.map((document, index) => `- ${index + 1}. ${document.originalName} (${document.status || 'uploaded'})`).join('\n')}`, citations: listed.map((document) => ({ documentId: document.id, documentName: document.originalName, snippet: document.status || 'uploaded', score: 1 })) };
}

async function askOllama(question, documents) {
  const source = documents.slice(0, 8).map((document) => `Document: ${document.originalName}\n${clip(document.extractedText || document.summary, 7000)}`).join('\n\n');
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${env.ollamaBaseUrl.replace(/\/$/, '')}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal, body: JSON.stringify({ model: env.ollamaChatModel, stream: false, messages: [{ role: 'system', content: 'Answer only from the supplied documents. State when the answer is absent. Do not use prior conversation context or invent facts.' }, { role: 'user', content: `Documents:\n${source}\n\nQuestion: ${question}` }] }) });
    if (!response.ok) return null;
    return (await response.json())?.message?.content?.trim() || null;
  } catch { return null; } finally { clearTimeout(timeout); }
}

export async function createQuestionAwareReply(message, documents) {
  const usable = documents.filter((document) => sentencesFor(document).length);
  if (!usable.length) return { content: `No meaningful extracted text is available in ${documents.map((document) => document.originalName).join(', ')}.`, citations: [] };
  const evidence = relevantEvidence(message, usable);
  const ollamaAnswer = await askOllama(message, usable);
  if (ollamaAnswer) return { content: ollamaAnswer, citations: citationsFor(evidence.length ? evidence : relevantEvidence('', usable)) };
  return deterministicAnswer(message, usable);
}
