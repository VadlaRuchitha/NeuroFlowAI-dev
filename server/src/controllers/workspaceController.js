import { repository } from '../data/repository.js';
import { httpError } from '../utils/httpError.js';

const ownedWorkspace = async (id, userId) => {
  const workspace = await repository.getOne('workspaces', { id, userId });
  if (!workspace) throw httpError(404, 'Workspace not found');
  return workspace;
};

export async function list(req, res) { res.json({ workspaces: await repository.getAll('workspaces', { userId: req.auth.id }, { createdAt: -1 }) }); }
export async function create(req, res) {
  const { name, description = '', color = '#6366f1' } = req.body;
  if (!name?.trim()) throw httpError(400, 'Workspace name is required');
  res.status(201).json({ workspace: await repository.create('workspaces', { userId: req.auth.id, name: name.trim(), description, color }) });
}
export async function get(req, res) { res.json({ workspace: await ownedWorkspace(req.params.id, req.auth.id) }); }
export async function update(req, res) {
  await ownedWorkspace(req.params.id, req.auth.id);
  const { name, description, color } = req.body;
  res.json({ workspace: await repository.updateById('workspaces', req.params.id, { ...(name !== undefined && { name }), ...(description !== undefined && { description }), ...(color !== undefined && { color }) }) });
}
export async function remove(req, res) {
  await ownedWorkspace(req.params.id, req.auth.id);
  await repository.deleteById('workspaces', req.params.id);
  await Promise.all(['documents', 'document_chunks', 'chat_threads', 'chat_messages', 'workflow_runs'].map((collection) => repository.deleteWhere(collection, { workspaceId: req.params.id, userId: req.auth.id })));
  res.status(204).end();
}
