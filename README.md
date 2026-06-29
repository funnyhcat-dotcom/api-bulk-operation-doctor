# api-bulk-operation-doctor

A zero-dependency CLI that audits bulk API operation docs for production-readiness.

Bulk endpoints look simple, then users hit duplicate records, silent partial failures, missing row-level errors, unsafe retries, unclear job status, and huge payload surprises. This tool turns those risks into a readable checklist.

## Quickstart

```bash
npx api-bulk-operation-doctor docs/bulk-import.md
```

## Usage

```text
api-bulk-operation-doctor <file.md> [--min-score 80] [--json] [--expect-fail]
```

## Options

| Option | Default | Description |
|---|---:|---|
| `--min-score <0-100>` | `80` | Minimum score needed for exit code 0. |
| `--json` | `false` | Print machine-readable output. |
| `--expect-fail` | `false` | Invert exit status for bad fixture tests. |
| `--help` | `false` | Print help. |

## Checks

- bulk endpoint clarity
- payload shape and stable item identifiers
- max items, payload size, file size, and batch limits
- async job/status behavior
- partial success/failure semantics
- per-item error mapping
- idempotency and retry safety
- rate/concurrency limits
- ordering guarantees
- webhook or polling completion
- request/response examples
- validation / dry-run / preflight
- cancellation, rollback, or cleanup

## CI usage

```yaml
- name: Audit bulk API docs
  run: npx api-bulk-operation-doctor docs/bulk-import.md --min-score 85
```

## Examples

```bash
node bin/api-bulk-operation-doctor.js examples/good.md --min-score 90
node bin/api-bulk-operation-doctor.js examples/bad.md --min-score 90 --expect-fail
```

## Exit codes

| Code | Meaning |
|---:|---|
| 0 | Score met the threshold. |
| 1 | Score was below the threshold. |
| 2 | Missing file, invalid option, or unreadable file. |

## Development

```bash
npm test
npm run check
```

## License

MIT
