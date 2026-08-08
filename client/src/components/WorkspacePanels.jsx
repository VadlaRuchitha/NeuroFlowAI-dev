import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, FileText, LoaderCircle, MessageSquare, Paperclip, Send, Sparkles, UploadCloud } from 'lucide-react';
import { chatApi, documentApi, runApi } from '../api/neuroflow.js';

const friendlyError = (error) => error?.response?.data?.message || 'Unable to complete this request. Please try again.';

export function DocumentPanel({ workspaceId }) {
  const input = useRef(); const qc = useQueryClient(); const [error, setError] = useState('');
  const documents = useQuery({ queryKey: ['documents', workspaceId], queryFn: () => documentApi.list(workspaceId), retry: false });
  const upload = useMutation({ mutationFn: (file) => documentApi.upload(workspaceId, file), onMutate: () => setError(''), onSuccess: () => qc.invalidateQueries({ queryKey: ['documents', workspaceId] }), onError: (error) => setError(friendlyError(error)) });
  const items = documents.data?.documents || [];
  return <section className="panel document-panel"><div className="panel-heading"><div><p className="eyebrow">Knowledge base</p><h2>Documents</h2></div><button className="icon-button" onClick={() => input.current?.click()} title="Upload document"><UploadCloud size={19}/></button><input ref={input} type="file" hidden accept=".pdf,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp" onChange={(event) => event.target.files[0] && upload.mutate(event.target.files[0])}/></div><button className="upload-zone" onClick={() => input.current?.click()}><UploadCloud size={24}/><span>{upload.isPending ? 'Uploading...' : 'Drop files here or browse'}</span><small>PDF, DOCX, TXT, CSV, Markdown, or image - max 10MB</small></button>{error && <p className="inline-error">{error}</p>}<div className="document-list">{documents.isLoading ? <Loading/> : items.length ? items.map((document) => <div className="document-row" key={document.id}><span className="file-icon"><FileText size={18}/></span><div><strong>{document.originalName}</strong><small>{document.status || 'Processing'}</small></div></div>) : <p className="empty-copy">Upload a file to begin building this workspace's knowledge base.</p>}</div></section>;
}

export function ChatPanel({ workspaceId }) {
  const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [threadId, setThreadId] = useState(null); const qc = useQueryClient();
  const chat = useQuery({ queryKey: ['chat', workspaceId, threadId], queryFn: () => threadId ? chatApi.messages(workspaceId, threadId) : chatApi.list(workspaceId), retry: false });
  useEffect(() => { setThreadId(null); setError(''); }, [workspaceId]);
  useEffect(() => { if (!threadId && chat.data?.thread?.id) setThreadId(chat.data.thread.id); }, [chat.data, threadId]);
  const send = useMutation({ mutationFn: () => chatApi.send(workspaceId, { message, ...(threadId && { threadId }) }), onMutate: () => setError(''), onSuccess: (response) => { setMessage(''); setThreadId(response.thread.id); qc.invalidateQueries({ queryKey: ['chat', workspaceId] }); }, onError: (requestError) => setError(friendlyError(requestError)) });
  const messages = chat.data?.messages || [];
  return <section className="panel chat-panel"><div className="panel-heading"><div><p className="eyebrow">Grounded conversation</p><h2>Ask your workspace</h2></div><span className="status-pill"><span/>Ready</span></div><div className="chat-messages">{messages.length ? messages.map((item, index) => <div className={`message ${item.role === 'user' ? 'user' : ''}`} key={item.id || index}><span>{item.role === 'user' ? 'You' : <Bot size={16}/>}</span><div><ChatContent content={item.content}/>{item.role === 'assistant' && item.citations?.length ? <small className="citation-label">Sources: {item.citations.map((citation) => citation.documentName).join(', ')}</small> : null}</div></div>) : <div className="chat-empty"><MessageSquare size={25}/><p>Ask about the documents in this workspace. Answers cite the source material.</p></div>}</div>{error && <p className="inline-error">{error}</p>}<form className="chat-input" onSubmit={(event) => { event.preventDefault(); if (message.trim() && !send.isPending) send.mutate(); }}><Paperclip size={18}/><input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask a question about your documents..."/><button disabled={send.isPending} aria-label="Send message">{send.isPending ? <LoaderCircle className="spin" size={18}/> : <Send size={18}/>}</button></form></section>;
}

export function WorkflowPanel({ workspaceId }) {
  const [error, setError] = useState(''); const qc = useQueryClient();
  const runs = useQuery({ queryKey: ['runs', workspaceId], queryFn: () => runApi.list(workspaceId), retry: false });
  const run = useMutation({ mutationFn: (type) => runApi.create(workspaceId, type, {}), onMutate: () => setError(''), onSuccess: () => qc.invalidateQueries({ queryKey: ['runs', workspaceId] }), onError: (requestError) => setError(friendlyError(requestError)) });
  const workflows = [['summarize', 'Summarize workspace'], ['compare', 'Compare documents'], ['meeting-action-items', 'Extract action items'], ['research-brief', 'Create research brief']];
  return <section className="panel workflow-panel"><div className="panel-heading"><div><p className="eyebrow">AI workflows</p><h2>Turn documents into decisions</h2></div><Sparkles size={20} className="accent"/></div><div className="workflow-grid">{workflows.map(([type, label]) => <button key={type} onClick={() => run.mutate(type)} disabled={run.isPending}><Sparkles size={16}/>{label}</button>)}</div>{error && <p className="inline-error">{error}</p>}<div className="run-list"><h3>Recent runs</h3>{runs.data?.runs?.length ? runs.data.runs.slice(0, 3).map((item) => <div key={item.id} className="run-row"><span><Sparkles size={15}/></span><div><strong>{item.title || item.type}</strong><small>{item.status}</small></div></div>) : <p className="empty-copy">Completed workflows will appear here.</p>}</div></section>;
}

function Loading() { return <div className="loading"><LoaderCircle className="spin" size={18}/>Loading...</div>; }
function ChatContent({ content }) {
  const table = parseMarkdownTable(content);
  if (!table) return <p>{content}</p>;
  return <div className="comparison-table-wrap"><table className="comparison-table"><thead><tr>{table.headers.map((header, index) => <th key={`${header}-${index}`}>{header}</th>)}</tr></thead><tbody>{table.rows.map((row, rowIndex) => <tr key={rowIndex}>{table.headers.map((header, columnIndex) => <td key={`${header}-${columnIndex}`}>{row[columnIndex] || 'Not available'}</td>)}</tr>)}</tbody></table></div>;
}

function parseMarkdownTable(content) {
  const lines = content.split('\n').map((line) => line.trim()).filter((line) => line.startsWith('|') && line.endsWith('|'));
  if (lines.length < 3 || !/^\|\s*:?-{3,}/.test(lines[1])) return null;
  const cells = (line) => line.slice(1, -1).split('|').map((cell) => cell.trim().replace(/\\\|/g, '|'));
  const headers = cells(lines[0]); const rows = lines.slice(2).map(cells).filter((row) => row.length === headers.length);
  return headers.length > 1 && rows.length ? { headers, rows } : null;
}
