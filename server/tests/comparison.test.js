import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStructuredComparison, renderComparison } from '../src/services/workflowService.js';

const documents = [
  { id: 'alpha', originalName: 'alpha.pdf', retrievalText: 'Objective: Build an alpha search system. Technologies: React and Express. Methodology: Chunk source files. Features: Inline citations. Results: Faster research. Conclusion: Alpha is ready.' },
  { id: 'beta', originalName: 'beta.pdf', retrievalText: 'Objective: Deliver beta analytics. Technologies: Python and PostgreSQL. Methodology: Aggregate metrics nightly. Features: Trend dashboards. Results: Better reporting. Conclusion: Beta is stable.' },
  { id: 'gamma', originalName: 'gamma.pdf', retrievalText: 'Objective: Create gamma automation. Technologies: Docker and Redis. Methodology: Run queued jobs. Features: Scheduled tasks. Results: Lower manual work. Conclusion: Gamma saves time.' },
  { id: 'delta', originalName: 'delta.pdf', retrievalText: 'Objective: Improve delta security. Technologies: Node and MongoDB. Methodology: Validate every request. Features: Role permissions. Results: Fewer access errors. Conclusion: Delta is safer.' }
];

test('four-document comparison retains independent section evidence in every column', () => {
  const comparison = buildStructuredComparison(documents);
  assert.equal(comparison.profiles.length, 4);
  assert.deepEqual(comparison.profiles.map((profile) => profile.sections.Objective), ['Build an alpha search system.', 'Deliver beta analytics.', 'Create gamma automation.', 'Improve delta security.']);
  assert.deepEqual(comparison.profiles.map((profile) => profile.sections.Technologies), ['React and Express.', 'Python and PostgreSQL.', 'Docker and Redis.', 'Node and MongoDB.']);
  const table = renderComparison(documents, 'table').content;
  for (const expected of ['alpha.pdf', 'beta.pdf', 'gamma.pdf', 'delta.pdf', 'Build an alpha search system.', 'Deliver beta analytics.', 'Create gamma automation.', 'Improve delta security.']) assert.match(table, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(table, /1 of 31/);
});

test('missing document sections are represented as Not available', () => {
  const comparison = buildStructuredComparison([{ id: 'minimal', originalName: 'minimal.pdf', retrievalText: 'Objective: Store archives safely.' }]);
  assert.equal(comparison.profiles[0].sections.Technologies, 'Not available');
  assert.equal(comparison.profiles[0].sections.Results, 'Not available');
});
