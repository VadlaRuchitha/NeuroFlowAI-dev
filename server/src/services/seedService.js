import bcrypt from 'bcryptjs';
import { repository } from '../data/repository.js';

export async function seedDemoData() {
  const email = 'demo@neuroflow.ai';
  let user = await repository.getOne('users', { email });
  if (!user) user = await repository.create('users', { name: 'Demo User', email, password: await bcrypt.hash('Password@123', 12) });
  if (await repository.count('workspaces', { userId: user.id })) return;
  const workspace = await repository.create('workspaces', { userId: user.id, name: 'Product Research', description: 'Sample workspace for exploring NeuroFlow AI.', color: '#6366f1' });
  const document = await repository.create('documents', { userId: user.id, workspaceId: workspace.id, originalName: 'product-notes.md', storedName: 'demo-product-notes.md', mimeType: 'text/markdown', size: 458, fileType: 'md', status: 'ready', extractedText: 'NeuroFlow AI helps teams turn uploaded information into grounded answers. The product should prioritize reliable citations, local-first processing, and simple workspace organization.', summary: 'Product direction for NeuroFlow AI.', pageCount: 1, metadata: { demo: true } });
  await repository.create('document_chunks', { userId: user.id, workspaceId: workspace.id, documentId: document.id, chunkIndex: 0, text: document.extractedText, tokenCountApprox: 25, embedding: [], metadata: { demo: true } });
}
