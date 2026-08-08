import { repository } from '../data/repository.js';
import { httpError } from '../utils/httpError.js';
import { createChunkCountReply, createQuestionAwareReply, createWorkspaceAwareReply, findReferencedDocuments, isChunkCountRequest, isCompareRequest } from '../services/chatService.js';
import { chunkText, cleanText, extractText, isMeaningfulText, isPdfTextLowQuality, summarizeText } from '../services/ingestionService.js';
import { buildWorkflowResult, renderComparison } from '../services/workflowService.js';

async function ownedWorkspace(workspaceId, userId) {
  const workspace = await repository.getOne('workspaces', { id: workspaceId, userId });
  if (!workspace) throw httpError(404, 'Workspace not found');
  return workspace;
}

async function preparePdfForChat(document, userId, workspaceId) {
  if (document.fileType !== 'pdf') return document;
  const currentText = document.extractedText || '';
  const shouldReprocess = isPdfTextLowQuality(currentText);
  let cleanedText = cleanText(currentText, 'pdf');
  const storagePath = document.metadata?.storagePath;
  if (shouldReprocess && storagePath) {
    try { cleanedText = cleanText(await extractText(storagePath, 'pdf'), 'pdf'); } catch { /* The cleaned stored text remains a safe fallback. */ }
  }
  if (!cleanedText) {
    return { ...document, extractedText: '', summary: '' };
  }
  if (cleanedText === currentText) return document;
  const updated = await repository.updateById('documents', document.id, { extractedText: cleanedText, summary: summarizeText(cleanedText), metadata: { ...(document.metadata || {}), pdfCleanedAt: new Date().toISOString() } });
  const chunks = chunkText(cleanedText);
  await repository.deleteWhere('document_chunks', { documentId: document.id, userId, workspaceId });
  await Promise.all(chunks.map((text, chunkIndex) => repository.create('document_chunks', { userId, workspaceId, documentId: document.id, chunkIndex, text, tokenCountApprox: Math.ceil(text.length / 4), embedding: [], metadata: { documentName: document.originalName } })));
  return updated;
}

async function comparisonReply(documents, message, userId, workspaceId) {
  const retrievedDocuments = await Promise.all(documents.map(async (document) => {
    const chunks = await repository.getAll('document_chunks', { userId, workspaceId, documentId: document.id }, { chunkIndex: 1 });
    return { ...document, retrievalText: chunks.map((chunk) => chunk.text).join('\n') || document.extractedText || '' };
  }));
  const result = buildWorkflowResult('compare', retrievedDocuments);
  if (retrievedDocuments.length < 2) return { content: 'Comparison requires at least two uploaded documents.', citations: result.citations };
  const format = /\btable\b/i.test(message) ? 'table' : /\b(paragraph|prose)\b/i.test(message) ? 'paragraph' : 'bullets';
  const comparison = renderComparison(retrievedDocuments, format);
  return { content: comparison.content, citations: result.citations };
}

export async function listChat(req, res) {
  const { workspaceId } = req.params;
  await ownedWorkspace(workspaceId, req.auth.id);
  const threads = await repository.getAll('chat_threads', { workspaceId, userId: req.auth.id }, { updatedAt: -1 });
  const thread = threads[0];
  const messages = thread ? await repository.getAll('chat_messages', { workspaceId, userId: req.auth.id, threadId: thread.id }, { createdAt: 1 }) : [];
  res.json({ threads, thread, messages });
}

export async function listThreadMessages(req, res) {
  const { workspaceId, threadId } = req.params;
  await ownedWorkspace(workspaceId, req.auth.id);
  const thread = await repository.getOne('chat_threads', { id: threadId, workspaceId, userId: req.auth.id });
  if (!thread) throw httpError(404, 'Chat thread not found');
  const messages = await repository.getAll('chat_messages', { workspaceId, userId: req.auth.id, threadId }, { createdAt: 1 });
  res.json({ thread, messages });
}

export async function sendMessage(req, res) {
  const { workspaceId } = req.params;
  const workspace = await ownedWorkspace(workspaceId, req.auth.id);
  const message = (req.body.message || req.body.question || '').trim();
  if (!message) throw httpError(400, 'A message is required');
  let thread = req.body.threadId && await repository.getOne('chat_threads', { id: req.body.threadId, workspaceId, userId: req.auth.id });
  if (!thread) thread = await repository.create('chat_threads', { userId: req.auth.id, workspaceId, title: message.slice(0, 70) });
  const userMessage = await repository.create('chat_messages', { userId: req.auth.id, workspaceId, threadId: thread.id, role: 'user', content: message, citations: [] });
  const workspaceDocuments = await repository.getAll('documents', { workspaceId, userId: req.auth.id }, { createdAt: -1 });
  const requestedDocuments = findReferencedDocuments(message, workspaceDocuments);
  const workspaceReply = createWorkspaceAwareReply(message, workspace, workspaceDocuments);
  const chunkCountRequest = isChunkCountRequest(message);
  const documentsWithChunkCounts = chunkCountRequest ? await Promise.all(workspaceDocuments.map(async (document) => {
    const chunks = await repository.getAll('document_chunks', { userId: req.auth.id, workspaceId, documentId: document.id });
    return { ...document, chunkCount: chunks.length, retrievalStatus: document.status === 'ready' && chunks.some((chunk) => isMeaningfulText(chunk.text)) ? 'ready' : 'unavailable' };
  })) : workspaceDocuments;
  const selectedDocuments = await Promise.all(requestedDocuments.documents.map((document) => preparePdfForChat(document, req.auth.id, workspaceId)));
  const compare = isCompareRequest(message);
  const allReadyDocuments = workspaceDocuments.filter((document) => document.status === 'ready');
  const preparedAllReadyDocuments = compare && !requestedDocuments.explicitFilename ? await Promise.all(allReadyDocuments.map((document) => preparePdfForChat(document, req.auth.id, workspaceId))) : allReadyDocuments;
  const reply = requestedDocuments.explicitFilename
    ? selectedDocuments.length !== requestedDocuments.requestedCount
      ? { content: 'Document not found.', citations: [] }
      : compare ? await comparisonReply(selectedDocuments, message, req.auth.id, workspaceId) : await createQuestionAwareReply(message, selectedDocuments)
    : chunkCountRequest ? createChunkCountReply(documentsWithChunkCounts) : workspaceReply || (compare ? await comparisonReply(preparedAllReadyDocuments, message, req.auth.id, workspaceId) : await createQuestionAwareReply(message, allReadyDocuments));
  const assistantMessage = await repository.create('chat_messages', { userId: req.auth.id, workspaceId, threadId: thread.id, role: 'assistant', content: reply.content, citations: reply.citations });
  await repository.updateById('chat_threads', thread.id, { updatedAt: new Date().toISOString() });
  res.status(201).json({ thread, userMessage, message: assistantMessage });
}
