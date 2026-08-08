import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MoreHorizontal } from 'lucide-react';
import { workspaceApi } from '../api/neuroflow.js';
import { AppShell } from '../components/AppShell.jsx';
import { ChatPanel, DocumentPanel, WorkflowPanel } from '../components/WorkspacePanels.jsx';

export function WorkspacePage() { const { workspaceId } = useParams(); const workspace = useQuery({ queryKey: ['workspace', workspaceId], queryFn: () => workspaceApi.get(workspaceId) }); const item = workspace.data?.workspace; return <AppShell action={<button className="icon-button"><MoreHorizontal size={20}/></button>}><Link to="/workspaces" className="back-link"><ArrowLeft size={16}/>All workspaces</Link>{workspace.isLoading ? <p>Loading workspace…</p> : !item ? <p className="inline-error">Workspace could not be loaded.</p> : <><section className="workspace-hero"><span className="workspace-color large" style={{ background: item.color }}/><div><p className="eyebrow">Workspace</p><h1>{item.name}</h1><p>{item.description || 'A focused space for your documents and decisions.'}</p></div></section><div className="workspace-stats"><span><strong>0</strong> Documents</span><span><strong>0</strong> Chunks</span><span><strong>0</strong> Workflow runs</span></div><div className="workspace-layout"><div className="workspace-left"><DocumentPanel workspaceId={workspaceId}/><WorkflowPanel workspaceId={workspaceId}/></div><ChatPanel workspaceId={workspaceId}/></div></>}</AppShell>; }
