#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { auditBulkOperationDocs, formatReport, parseArgs } from '../src/index.js';

function main(argv) {
  let options;
  try { options = parseArgs(argv); } catch (error) { console.error(error.message); return 2; }
  if (options.help) {
    console.log(`api-bulk-operation-doctor

Usage:
  api-bulk-operation-doctor <file.md> [--min-score 80] [--json] [--expect-fail]

Checks bulk API docs for production details:
  - limits, payload shape, async jobs, partial failures, per-item errors
  - idempotency, retries, rate limits, ordering, webhooks, examples

Examples:
  api-bulk-operation-doctor docs/bulk-import.md
  api-bulk-operation-doctor README.md --min-score 90 --json`);
    return 0;
  }
  if (!options.file) { console.error('Missing file. Run: api-bulk-operation-doctor <file.md>'); return 2; }
  let text;
  try { text = readFileSync(resolve(options.file), 'utf8'); } catch (error) { console.error(`Cannot read ${options.file}: ${error.message}`); return 2; }
  const report = auditBulkOperationDocs(text, options);
  console.log(options.json ? JSON.stringify(report, null, 2) : formatReport(report));
  const passed = report.score >= options.minScore;
  if (options.expectFail) return passed ? 1 : 0;
  return passed ? 0 : 1;
}
process.exitCode = main(process.argv.slice(2));
