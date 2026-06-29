const CHECKS = [
  { id: 'bulk-endpoint', points: 8, message: 'Clearly identifies a bulk endpoint or operation.', test: t => /(bulk|batch|import|export|mass update|upsert many|create many)/i.test(t) && /(POST|PUT|PATCH|DELETE|\/v\d|endpoint|operation)/i.test(t) },
  { id: 'payload-shape', points: 9, message: 'Documents request payload shape and item identifiers.', test: t => /(items|records|rows|objects|array)/i.test(t) && /(id|external_id|client_id|reference|schema|field|required)/i.test(t) },
  { id: 'limits', points: 9, message: 'States max items, payload size, or file size limits.', test: t => /(maximum|max\b|limit|up to|no more than|payload size|file size|MB|MiB|items per request|batch size)/i.test(t) },
  { id: 'async-job', points: 9, message: 'Explains synchronous vs asynchronous behavior and job IDs/status.', test: t => /(async|asynchronous|202 Accepted|job id|operation id|status endpoint|poll|queued|processing|completed)/i.test(t) },
  { id: 'partial-failure', points: 10, message: 'Defines partial success/failure semantics.', test: t => /(partial failure|partial success|partially|some items|failed items|succeeded items|all-or-nothing|atomic|rollback)/i.test(t) },
  { id: 'per-item-errors', points: 9, message: 'Shows per-item error mapping with index/id/code/message.', test: t => /(errors|failures|invalid_items)/i.test(t) && /(index|row|item_id|id|code|message|path|field)/i.test(t) },
  { id: 'idempotency', points: 8, message: 'Documents idempotency key, dedupe key, or retry safety.', test: t => /(idempotency|idempotent|dedupe|duplicate|retry safe|client token|Idempotency-Key)/i.test(t) },
  { id: 'retry-rate-limit', points: 7, message: 'Mentions retry/backoff and rate/concurrency limits.', test: t => /(retry|backoff|Retry-After|rate limit|429|concurrency|parallel|throttle)/i.test(t) },
  { id: 'ordering', points: 6, message: 'Explains ordering guarantees or says order is not guaranteed.', test: t => /(order|ordering|ordered|same order|not guaranteed|sequence|dependency)/i.test(t) },
  { id: 'webhook-or-polling', points: 6, message: 'Explains completion notification via webhook or polling.', test: t => /(webhook|callback|poll|status endpoint|GET .*status|notification|event)/i.test(t) },
  { id: 'examples', points: 9, message: 'Includes concrete request and response examples.', test: t => /(curl|POST\s+\/|```json|https?:\/\/)/i.test(t) && /(response|returns|202|200|207|job|errors)/i.test(t) },
  { id: 'validation', points: 6, message: 'Documents validation rules and preflight/dry-run if available.', test: t => /(validation|validate|dry[- ]run|preflight|schema|invalid|required field)/i.test(t) },
  { id: 'cleanup-cancel', points: 4, message: 'Mentions cancellation, rollback, or cleanup for long jobs.', test: t => /(cancel|cancellation|rollback|cleanup|delete job|abort|undo)/i.test(t) }
];

export function parseArgs(argv) {
  const options = { file: '', minScore: 80, json: false, help: false, expectFail: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--json') options.json = true;
    else if (arg === '--expect-fail') options.expectFail = true;
    else if (arg === '--min-score') {
      const n = Number(argv[++i]);
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error('--min-score must be 0-100');
      options.minScore = n;
    } else if (arg.startsWith('--')) throw new Error(`Unknown option: ${arg}`);
    else if (!options.file) options.file = arg;
    else throw new Error(`Unexpected argument: ${arg}`);
  }
  return options;
}

export function auditBulkOperationDocs(markdown, options = {}) {
  const text = String(markdown || '');
  const checks = CHECKS.map(c => ({ id: c.id, points: c.points, passed: c.test(text), message: c.message }));
  const earned = checks.filter(c => c.passed).reduce((s, c) => s + c.points, 0);
  const possible = checks.reduce((s, c) => s + c.points, 0);
  const score = Math.round((earned / possible) * 100);
  const warnings = buildWarnings(text);
  return {
    score,
    minScore: options.minScore ?? 80,
    passed: score >= (options.minScore ?? 80),
    earned,
    possible,
    checks,
    warnings,
    recommendations: checks.filter(c => !c.passed).map(c => recommendationFor(c.id))
  };
}

function buildWarnings(text) {
  const warnings = [];
  if (/(bulk|batch)/i.test(text) && /200 OK/i.test(text) && !/(202|207|partial|job)/i.test(text)) warnings.push('Bulk endpoints often need 202/207, job status, or partial result semantics; document why 200 is enough.');
  if (/retry/i.test(text) && !/(idempotency|dedupe|duplicate|Idempotency-Key)/i.test(text)) warnings.push('Retry guidance should include idempotency or duplicate prevention.');
  if (/(delete|remove|mass update|bulk update)/i.test(text) && !/(dry[- ]run|preview|rollback|cancel|confirm)/i.test(text)) warnings.push('Destructive bulk operations should document preview, dry-run, rollback, or cancellation.');
  return warnings;
}

function recommendationFor(id) {
  return {
    'bulk-endpoint': 'Name the bulk endpoint/operation and HTTP method clearly.',
    'payload-shape': 'Show the request schema, item array, required fields, and stable item identifiers.',
    limits: 'Publish max item count, payload/file size, and batch size limits.',
    'async-job': 'Explain whether the operation is synchronous or returns a 202 job/status resource.',
    'partial-failure': 'Define all-or-nothing vs partial success behavior and rollback rules.',
    'per-item-errors': 'Show per-item errors with index/id/code/message so clients can fix individual rows.',
    idempotency: 'Document Idempotency-Key, dedupe keys, or duplicate handling for safe retries.',
    'retry-rate-limit': 'Explain retry/backoff, 429, Retry-After, and concurrency limits.',
    ordering: 'State whether processing order is guaranteed or not.',
    'webhook-or-polling': 'Document polling or webhook completion notifications.',
    examples: 'Add curl plus JSON request/response examples for success and failure.',
    validation: 'Document validation rules and dry-run/preflight behavior.',
    'cleanup-cancel': 'Explain cancellation, rollback, or cleanup for long-running jobs.'
  }[id] || `Improve ${id}.`;
}

export function formatReport(report) {
  const lines = [`${report.passed ? '✅' : '❌'} api-bulk-operation-doctor score: ${report.score}/100 (minimum ${report.minScore})`, ''];
  for (const c of report.checks) lines.push(`${c.passed ? '✅' : '❌'} ${c.id} (+${c.points}) — ${c.message}`);
  if (report.warnings.length) lines.push('', 'Warnings:', ...report.warnings.map(w => `- ${w}`));
  if (report.recommendations.length) lines.push('', 'Recommendations:', ...report.recommendations.map(r => `- ${r}`));
  return lines.join('\n');
}
