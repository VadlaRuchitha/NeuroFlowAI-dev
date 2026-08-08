const sentenceList = (text, limit = 5) => text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).filter((item) => item.length > 18).slice(0, limit);
const clip = (text, length = 520) => (text || '').replace(/\s+/g, ' ').trim().slice(0, length);
const commonTerms = new Set(['about', 'after', 'agent', 'agents', 'also', 'application', 'backend', 'build', 'client', 'data', 'document', 'documents', 'each', 'frontend', 'from', 'into', 'local', 'must', 'only', 'project', 'should', 'system', 'that', 'their', 'them', 'this', 'through', 'user', 'users', 'with', 'workflows', 'workspace', 'workspaces']);
const comparisonSections = [
  ['Objective', ['objective', 'goal', 'purpose', 'aim', 'mission', 'scope', 'problem']],
  ['Technologies', ['react', 'vite', 'tailwind', 'javascript', 'node', 'express', 'mongodb', 'mongoose', 'ollama', 'python', 'docker', 'kubernetes', 'postgres', 'redis', 'graphql', 'api', 'llm', 'ai']],
  ['Methodology', ['methodology', 'method', 'approach', 'process', 'architecture', 'implementation', 'pipeline', 'retrieval', 'chunking', 'embedding']],
  ['Features', ['feature', 'capability', 'support', 'allow', 'workflow', 'functionality', 'upload', 'citation', 'authentication']],
  ['Results', ['result', 'outcome', 'benefit', 'impact', 'performance', 'evaluation', 'achieved', 'improve']],
  ['Conclusion', ['conclusion', 'conclude', 'summary', 'therefore', 'overall', 'future work']]
];
const sectionAliases = {
  Objective: ['objective', 'objectives', 'goal', 'goals', 'purpose', 'aim', 'mission', 'scope'],
  Technologies: ['technologies', 'technology', 'tech stack', 'tools', 'frameworks'],
  Methodology: ['methodology', 'method', 'approach', 'process', 'architecture', 'implementation'],
  Features: ['features', 'feature', 'capabilities', 'capability', 'functionality'],
  Results: ['results', 'result', 'outcomes', 'outcome', 'findings', 'performance'],
  Conclusion: ['conclusion', 'conclusions', 'summary', 'final remarks']
};

const cleanComparisonText = (text) => (text || '').replace(/\b(?:page\s*)?\d+\s*(?:of|\/)\s*\d+\b/gi, ' ').replace(/^\s*\d{1,4}\s*$/gm, ' ').replace(/\s+/g, ' ').trim();
const comparisonUnits = (document) => {
  const raw = (document.retrievalText || document.extractedText || document.summary || '').replace(/\b(?:page\s*)?\d+\s*(?:of|\/)\s*\d+\b/gi, ' ').replace(/^\s*\d{1,4}\s*$/gm, ' ');
  return raw.split(/\n+/).flatMap((line) => line.split(/(?<=[.!?])\s+/)).map((item) => cleanComparisonText(item)).filter((item) => item.length > 18);
};
const cell = (text) => cleanComparisonText(text).replace(/\|/g, '\\|').slice(0, 280) || 'Not available';
const sourceForComparison = (document) => (document.retrievalText || document.extractedText || document.summary || '').replace(/\b(?:page\s*)?\d+\s*(?:of|\/)\s*\d+\b/gi, ' ');
const wordMatch = (text, keyword) => new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\ /g, '\\s+')}\\b`, 'i').test(text);

function explicitSectionBlocks(document) {
  const raw = sourceForComparison(document);
  const labels = Object.entries(sectionAliases).flatMap(([section, aliases]) => aliases.map((alias) => ({ section, alias }))).sort((a, b) => b.alias.length - a.alias.length);
  const matcher = new RegExp(`\\b(${labels.map(({ alias }) => alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\ /g, '\\s+')).join('|')})\\b\\s*[:\\-]`, 'gi');
  const hits = [...raw.matchAll(matcher)].map((match) => {
    const normalized = match[1].toLowerCase().replace(/\s+/g, ' ');
    const label = labels.find(({ alias }) => alias === normalized);
    return { section: label?.section, index: match.index, end: match.index + match[0].length };
  }).filter(({ section }) => section);
  const blocks = Object.fromEntries(comparisonSections.map(([section]) => [section, []]));
  hits.forEach((hit, index) => {
    const next = hits[index + 1]?.index ?? raw.length;
    const value = cell(raw.slice(hit.end, next));
    if (value !== 'Not available') blocks[hit.section].push(value);
  });
  return blocks;
}

function documentProfile(document) {
  const units = comparisonUnits(document);
  const explicit = explicitSectionBlocks(document);
  const sectionValues = Object.fromEntries(comparisonSections.map(([name, keywords]) => {
    if (explicit[name]?.length) return [name, cell(explicit[name].join(' '))];
    const ranked = units.map((unit) => ({ unit, score: keywords.reduce((score, keyword) => score + (wordMatch(unit, keyword) ? 1 : 0), 0) })).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score);
    return [name, ranked.length ? cell(ranked.slice(0, 2).map(({ unit }) => unit).join(' ')) : 'Not available'];
  }));
  return { documentId: document.id, documentName: document.originalName, sections: sectionValues, takeaway: units.length ? cell(units.slice(0, 2).join(' ')) : 'Not available' };
}

function sharedTerms(values) {
  const sets = values.filter((value) => value !== 'Not available').map((value) => new Set((value.toLowerCase().match(/[a-z][a-z-]{3,}/g) || []).filter((word) => !commonTerms.has(word))));
  if (sets.length < 2) return [];
  return [...sets[0]].filter((word) => sets.slice(1).every((set) => set.has(word))).slice(0, 5);
}

export function buildStructuredComparison(documents) {
  const profiles = documents.map(documentProfile);
  const similarities = comparisonSections.flatMap(([section]) => {
    const terms = sharedTerms(profiles.map((profile) => profile.sections[section]));
    return terms.length ? [`${section}: shared terms include ${terms.join(', ')}.`] : [];
  });
  const differences = comparisonSections.flatMap(([section]) => {
    const values = profiles.map((profile) => profile.sections[section]);
    return new Set(values).size > 1 ? [`${section}: ${profiles.map((profile) => `${profile.documentName} - ${profile.sections[section]}`).join('; ')}`] : [];
  });
  return { profiles, overview: `Compared ${documents.length} selected documents: ${documents.map((document) => document.originalName).join(', ')}.`, similarities: similarities.length ? similarities : ['No section-level terminology is shared across all selected documents.'], differences };
}

export function renderComparison(documents, format = 'bullets') {
  const comparison = buildStructuredComparison(documents);
  const { profiles } = comparison;
  if (format === 'table') {
    const header = `| Section | ${profiles.map((profile) => cell(profile.documentName)).join(' | ')} |`;
    const divider = `| --- | ${profiles.map(() => '---').join(' | ')} |`;
    const rows = [['Document Name', ...profiles.map((profile) => profile.documentName)], ...comparisonSections.map(([section]) => [section, ...profiles.map((profile) => profile.sections[section])])];
    return { ...comparison, content: [header, divider, ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`)].join('\n') };
  }
  if (format === 'paragraph') {
    return { ...comparison, content: `${comparison.overview} ${comparisonSections.map(([section]) => `${section}: ${profiles.map((profile) => `${profile.documentName} states ${profile.sections[section]}`).join('; ')}`).join(' ')}` };
  }
  return { ...comparison, content: `${comparison.overview}\n\n${comparisonSections.map(([section]) => `## ${section}\n${profiles.map((profile) => `- **${profile.documentName}:** ${profile.sections[section]}`).join('\n')}`).join('\n\n')}` };
}

function termsFor(document) {
  const counts = new Map();
  for (const word of (document.extractedText || document.summary || '').toLowerCase().match(/[a-z][a-z0-9-]{3,}/g) || []) {
    if (!commonTerms.has(word)) counts.set(word, (counts.get(word) || 0) + 1);
  }
  return counts;
}

function topTerms(counts, allowed = null, limit = 6) {
  return [...counts.entries()].filter(([word]) => !allowed || allowed.has(word)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([word]) => word);
}

function citationsFor(documents) {
  return documents.slice(0, 5).map((document) => ({ documentId: document.id, documentName: document.originalName, snippet: clip(document.extractedText, 220), score: 1 }));
}

function noDocumentsOutput(type) {
  const message = 'No ready documents are available in this workspace. Upload and process documents, then run this workflow again.';
  if (type === 'summarize') return { summary: message, keyPoints: [] };
  if (type === 'compare') return { overview: message, similarities: [], differences: [], documentTakeaways: [] };
  if (type === 'meeting-action-items') return { summary: message, actionItems: [] };
  return { title: 'Research brief', executiveSummary: message, themes: [], conclusion: '' };
}

export function buildWorkflowResult(type, documents, input = {}) {
  if (!documents.length) return { output: noDocumentsOutput(type), citations: [] };
  const citations = citationsFor(documents);
  const joined = documents.map((document) => document.extractedText || document.summary || '').join('\n\n');
  if (type === 'summarize') {
    const points = sentenceList(joined, 5);
    return { output: { summary: points.slice(0, 3).join(' ') || clip(joined, 700), keyPoints: points }, citations };
  }
  if (type === 'compare') {
    if (documents.length < 2) return { output: { overview: 'Select or upload at least two ready documents to compare them.', similarities: [], differences: [], documentTakeaways: documents.map((doc) => ({ documentId: doc.id, documentName: doc.originalName, takeaway: clip(doc.summary || doc.extractedText, 230) })) }, citations };
    const comparison = buildStructuredComparison(documents);
    return { output: { overview: comparison.overview, similarities: comparison.similarities, differences: comparison.differences, documentTakeaways: comparison.profiles.map((profile) => ({ documentId: profile.documentId, documentName: profile.documentName, takeaway: profile.takeaway })), sections: comparison.profiles }, citations };
  }
  if (type === 'meeting-action-items') {
    const lines = joined.split(/\n|(?<=[.!?])\s+/).map((line) => line.trim()).filter(Boolean);
    const candidates = lines.filter((line) => /\b(todo|action|follow up|follow-up|need to|should|must|assign|deadline|deliver)\b/i.test(line)).slice(0, 8);
    const actionItems = candidates.map((task) => ({ task: clip(task, 220), owner: 'Unassigned', priority: /urgent|asap|critical/i.test(task) ? 'High' : 'Medium', dueNote: '' }));
    return { output: { summary: sentenceList(joined, 2).join(' ') || clip(joined, 400), actionItems }, citations };
  }
  const themes = documents.slice(0, 4).map((doc) => ({ heading: doc.originalName, details: sentenceList(doc.summary || doc.extractedText, 3) }));
  return { output: { title: input.topic || 'Workspace research brief', executiveSummary: sentenceList(joined, 3).join(' ') || clip(joined, 600), themes, conclusion: `This brief is based on ${documents.length} ready document${documents.length === 1 ? '' : 's'} in the workspace.` }, citations };
}

export const workflowTitles = { summarize: 'Workspace summary', compare: 'Document comparison', 'meeting-action-items': 'Meeting action items', 'research-brief': 'Research brief' };
