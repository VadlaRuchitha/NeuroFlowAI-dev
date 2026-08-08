import { repository } from '../data/repository.js';
import { httpError } from '../utils/httpError.js';
import { buildWorkflowResult, workflowTitles } from '../services/workflowService.js';

const types = new Set(['summarize', 'compare', 'meeting-action-items', 'research-brief']);
async function ownedWorkspace(workspaceId, userId) {
  const workspace = await repository.getOne('workspaces', { id: workspaceId, userId });
  if (!workspace) throw httpError(404, 'Workspace not found');
  return workspace;
}

export async function listRuns(req, res) {
  await ownedWorkspace(req.params.workspaceId, req.auth.id);
  const runs = await repository.getAll('workflow_runs', { workspaceId: req.params.workspaceId, userId: req.auth.id }, { createdAt: -1 });
  res.json({ runs });
}

export async function createRun(req, res) {
  const { workspaceId, type } = req.params;
  if (!types.has(type)) throw httpError(400, 'Unsupported workflow type');
  await ownedWorkspace(workspaceId, req.auth.id);
  const input = req.body || {};
  const allDocuments = await repository.getAll('documents', { workspaceId, userId: req.auth.id, status: 'ready' });
  const requestedIds = type === 'compare' && Array.isArray(input.documentIds) ? [...new Set(input.documentIds)] : [];
  const requestedDocuments = requestedIds.length >= 2 ? allDocuments.filter((document) => requestedIds.includes(document.id)) : [];
  // Comparison is workspace-wide by default. A caller may narrow it only to a valid selection of two or more ready documents.
  const selectedDocuments = type === 'compare' && requestedDocuments.length >= 2 ? requestedDocuments : allDocuments;
  if (type === 'compare' && selectedDocuments.length < 2) throw httpError(400, 'Comparison requires at least two ready documents in this workspace');
  if (type !== 'compare' && !selectedDocuments.length) throw httpError(400, 'This workflow requires at least one ready document in this workspace');
  let run = await repository.create('workflow_runs', { userId: req.auth.id, workspaceId, type, status: 'queued', title: workflowTitles[type], input, output: null, citations: [], evaluation: null, trace: [{ stage: 'queued', at: new Date().toISOString() }] });
  run = await repository.updateById('workflow_runs', run.id, { status: 'running', trace: [...run.trace, { stage: 'fallback-workflow', at: new Date().toISOString(), detail: 'Using deterministic local fallback; Ollama integration is not configured.' }] });
  const result = buildWorkflowResult(type, selectedDocuments, input);
  run = await repository.updateById('workflow_runs', run.id, { status: 'completed', output: result.output, citations: result.citations, evaluation: { confidence: selectedDocuments.length ? 'medium' : 'low', note: 'Generated with deterministic document-grounded fallback logic.' }, trace: [...run.trace, { stage: 'completed', at: new Date().toISOString(), detail: `Processed ${selectedDocuments.length} ready document(s).` }] });
  res.status(201).json({ run });
}

export async function getRun(req, res) {
  const run = await repository.getOne('workflow_runs', { id: req.params.id, userId: req.auth.id });
  if (!run) throw httpError(404, 'Workflow run not found');
  res.json({ run });
}
