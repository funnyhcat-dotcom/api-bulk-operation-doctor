# Bulk customer import

`POST /v1/customers/bulk_import` creates or updates many customers in one batch operation.

## Request payload

```json
{
  "items": [
    { "external_id": "cust_001", "email": "ada@example.com", "name": "Ada" }
  ],
  "dry_run": false
}
```

Each item requires `external_id` and `email`. `external_id` is the stable item identifier used for dedupe and per-item errors.

## Limits

Maximum 1,000 records per request. Payload size limit is 10 MB. Run multiple batches instead of increasing batch size. Concurrency limit: 3 bulk jobs per account.

## Async job behavior

Large imports are asynchronous. The API returns `202 Accepted` with a `job_id`. Poll the status endpoint or subscribe to a webhook event.

```bash
curl -X POST https://api.example.com/v1/customers/bulk_import \
  -H 'Idempotency-Key: import-2026-06-29-a' \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"external_id":"cust_001","email":"ada@example.com"}]}'
```

Response:

```json
{
  "job_id": "job_123",
  "status": "queued",
  "status_url": "/v1/bulk_jobs/job_123"
}
```

## Completion and polling

```bash
curl https://api.example.com/v1/bulk_jobs/job_123
```

A `bulk_job.completed` webhook is sent when processing is completed.

## Partial failures

Bulk imports are not all-or-nothing. Successful items stay committed and failed items are returned in `invalid_items`. There is no automatic rollback after partial success.

```json
{
  "status": "completed",
  "succeeded_count": 999,
  "failed_count": 1,
  "errors": [
    { "index": 7, "external_id": "cust_008", "code": "invalid_email", "message": "email is invalid", "field": "email" }
  ]
}
```

## Idempotency and retries

Send an `Idempotency-Key` for every bulk request. Retrying the same key is retry safe and returns the existing job instead of creating duplicates. Use exponential backoff and respect `429 Retry-After`.

## Ordering

Processing order is not guaranteed. Do not send dependent rows in the same batch; sequence them in separate jobs if order matters.

## Validation and dry-run

Set `dry_run=true` for preflight validation without creating records. Required field validation runs before processing.

## Cancellation and cleanup

Queued jobs can be canceled with `DELETE /v1/bulk_jobs/{job_id}`. Completed jobs cannot be undone automatically; use a compensating bulk update to clean up records.
