import { repository } from '../data/repository.js';

export async function getDashboard(req, res) {
  const userId = req.auth.id;
  const [workspaces, documents, runs] = await Promise.all([
    repository.getAll('workspaces', { userId }, { createdAt: -1 }),
    repository.getAll('documents', { userId }, { createdAt: -1 }),
    repository.getAll('workflow_runs', { userId }, { createdAt: -1 })
  ]);
  res.json({
    counts: { workspaces: workspaces.length, documents: documents.length, readyDocuments: documents.filter((document) => document.status === 'ready').length, workflowRuns: runs.length },
    recentWorkspaces: workspaces.slice(0, 6),
    recentRuns: runs.slice(0, 8)
  });
}
