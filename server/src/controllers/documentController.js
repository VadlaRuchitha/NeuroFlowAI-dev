import { repository } from '../data/repository.js';
import { httpError } from '../utils/httpError.js';
import { getFileType } from '../middleware/upload.js';
import { chunkText, cleanText, extractText, isMeaningfulText, summarizeText } from '../services/ingestionService.js';

async function getOwnedWorkspace(workspaceId, userId) {
  const workspace = await repository.getOne('workspaces', { id: workspaceId, userId });
  if (!workspace) throw httpError(404, 'Workspace not found');
  return workspace;
}

async function indexDocument(document) {
  const storagePath = document.metadata?.storagePath;
  if (!storagePath) throw httpError(400, 'Stored upload path is missing');
  const extractedText = cleanText(await extractText(storagePath, document.fileType), document.fileType);
  if (!isMeaningfulText(extractedText, document.fileType)) throw new Error('No meaningful text could be extracted from this document');
  const chunks = chunkText(extractedText).filter((text) => isMeaningfulText(text));
  if (!chunks.length) throw new Error('No retrievable chunks could be created from this document');
  await repository.deleteWhere('document_chunks', { documentId: document.id, userId: document.userId, workspaceId: document.workspaceId });
  await Promise.all(chunks.map((text, chunkIndex) => repository.create('document_chunks', {
    userId: document.userId, workspaceId: document.workspaceId, documentId: document.id, chunkIndex, text,
    tokenCountApprox: Math.ceil(text.length / 4), embedding: [], metadata: { documentName: document.originalName, embeddingStatus: 'not-generated' }
  })));
  return repository.updateById('documents', document.id, {
    status: 'ready', extractedText, summary: summarizeText(extractedText), processingError: '',
    metadata: { ...(document.metadata || {}), extractedTextLength: extractedText.length, chunkCount: chunks.length, embeddingStatus: 'not-generated', retrievalStatus: 'ready', indexedAt: new Date().toISOString() }
  });
}

export async function listWorkspaceDocuments(req, res) {
  await getOwnedWorkspace(req.params.workspaceId, req.auth.id);
  const documents = await repository.getAll('documents', { workspaceId: req.params.workspaceId, userId: req.auth.id }, { createdAt: -1 });
  res.json({ documents });
}

export async function uploadWorkspaceDocument(req, res) {
  await getOwnedWorkspace(req.params.workspaceId, req.auth.id);
  if (!req.file) throw httpError(400, 'A document file is required');
  const fileType = getFileType(req.file.originalname);
  const document = await repository.create('documents', {
    userId: req.auth.id, workspaceId: req.params.workspaceId, originalName: req.file.originalname,
    storedName: req.file.filename, mimeType: req.file.mimetype, size: req.file.size, fileType,
    status: 'processing', extractedText: '', summary: '', pageCount: 0, uploadedAt: new Date().toISOString(), metadata: { storagePath: req.file.path }
  });
  try {
    const indexed = await indexDocument(document);
    res.status(201).json({ document: indexed, chunksCreated: indexed.metadata.chunkCount });
  } catch (error) {
    const failed = await repository.updateById('documents', document.id, { status: 'failed', processingError: error.message, metadata: { ...(document.metadata || {}), retrievalStatus: 'unavailable' } });
    res.status(422).json({ message: error.message, document: failed, chunksCreated: 0 });
  }
}

export async function diagnoseWorkspaceDocuments(req, res) {
  await getOwnedWorkspace(req.params.workspaceId, req.auth.id);
  const documents = await repository.getAll('documents', { workspaceId: req.params.workspaceId, userId: req.auth.id }, { uploadedAt: 1 });
  const diagnostics = await Promise.all(documents.map(async (document) => {
    const chunks = await repository.getAll('document_chunks', { documentId: document.id, userId: req.auth.id, workspaceId: req.params.workspaceId }, { chunkIndex: 1 });
    const embeddedChunks = chunks.filter((chunk) => Array.isArray(chunk.embedding) && chunk.embedding.length).length;
    const diagnostic = { documentId: document.id, filename: document.originalName, status: document.status, extractedTextLength: (document.extractedText || '').length, chunkCount: chunks.length, embeddedChunks, embeddingStatus: embeddedChunks === chunks.length && chunks.length ? 'ready' : 'not-generated', retrievalStatus: document.status === 'ready' && chunks.some((chunk) => isMeaningfulText(chunk.text)) ? 'ready' : 'unavailable', processingError: document.processingError || null };
    console.info('[document-diagnostics]', diagnostic);
    return diagnostic;
  }));
  res.json({ workspaceId: req.params.workspaceId, documents: diagnostics });
}

export async function reprocessDocument(req, res) {
  const document = await repository.getOne('documents', { id: req.params.id, userId: req.auth.id });
  if (!document) throw httpError(404, 'Document not found');
  await repository.updateById('documents', document.id, { status: 'processing', processingError: '' });
  try { const indexed = await indexDocument(document); res.json({ document: indexed, chunksCreated: indexed.metadata.chunkCount }); }
  catch (error) { const failed = await repository.updateById('documents', document.id, { status: 'failed', processingError: error.message, metadata: { ...(document.metadata || {}), retrievalStatus: 'unavailable' } }); res.status(422).json({ message: error.message, document: failed }); }
}
