# Glance

Glance is a service operations dashboard for a ten-minute morning review. It shows request volume, overall error rate, and recorded infrastructure cost across eight services and 30 days. Filter by service or date, search service names, switch chart metrics, and sort the service table. The dashboard calls out deteriorating services and shows which source records affected coverage.

![Glance production dashboard showing the overview, search service alerts, request chart, and service breakdown](docs/dashboard.jpg)

## Run locally

Use Node.js 22.18+ on the 22.x line or Node.js 24+, with npm. From the repository root:

```sh
npm ci
npm run dev
```

Open [Glance](http://127.0.0.1:5173/). The root dev command starts Vite and Express together. No environment variables or external services are required.

## Stack and architecture

| Path | Role |
| --- | --- |
| `frontend/` | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, and Recharts. Sends same-origin API requests through Vite’s development proxy. |
| `backend/` | Node.js, Express, and TypeScript. Reads the supplied JSON, validates rows with Zod, and computes summaries and alerts from an in-memory snapshot. |
| `shared/` | TypeScript contracts for records and API responses. |
| `design/` | Original visual design reference. |
| `backend/tests/` | Vitest coverage for processing, aggregation, query validation, and alert rules. |

## API

| Endpoint | Returns |
| --- | --- |
| `GET /api/health` | Server status. |
| `GET /api/services` | Service identifiers and observed regions. |
| `GET /api/dashboard` | Overview, daily series, per-service summaries and daily series, alerts, date ranges, and source data quality. |

The dashboard accepts `service` as an exact identifier and `search` as a substring of the service name, both case-insensitive. The inclusive `startDate` and `endDate` parameters use `YYYY-MM-DD`. For example, `/api/dashboard?service=search&startDate=2026-10-17&endDate=2026-10-30`. Invalid parameters return HTTP 400. Valid filters that match nothing return HTTP 200 with empty series and unavailable rates.

## Metrics and data quality

- **Requests and errors** are summed across retained observations. **Error rate** is total errors divided by total requests, expressed as a percentage. It is unavailable when requests total zero.
- **Recorded cost** sums nonnegative USD observations. A negative cost is excluded as unconfirmed spend. Its row still contributes traffic, errors, and latency.
- **Average daily p95** is the arithmetic mean of available daily service p95 observations. Missing latency remains unavailable. A period-wide p95 needs the underlying latency distribution.
- Exact duplicates count once. Service names are trimmed and lowercased. On October 19, the canonical `payments-api` row takes precedence over a conflicting case variant. The `web-gateway` observation on that date remains missing. Malformed rows and unresolved conflicts are reported and excluded. Missing service-days stay gaps in the series.

The processor retains 239 of 241 source rows, with one expected service-day missing. The full selection yields **44,229,319 requests**, **167,518 errors**, a **0.378749% error rate**, and **$16,713.25 recorded cost**. The data-quality panel always describes the full source snapshot.

### Insight detection

The backend compares the final seven calendar days in the selected range with the seven immediately before them. Each service needs complete daily records and at least 1,000 requests per week. Alerts require both relative growth and a meaningful absolute change.

| Metric | Threshold |
| --- | --- |
| Error rate | At least 50% higher and at least 0.25 percentage points higher, with 10 or more baseline errors. |
| Average daily p95 | At least 25% and 25 ms higher, with all daily values available and a baseline of at least 20 ms. |
| Recorded cost | At least 25% and $25 higher, with complete cost coverage, at least $35 in baseline spend, and cost per request up at least 20%. |

On the full selection, `search` is flagged for rising error rate and latency. See [AGENTS.md](AGENTS.md) for the detailed audit and alert guardrails.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

The test suite covers duplicates, missing latency, negative cost, volume-weighted error rates, dynamic alerts, and empty or invalid selections. The build checks both workspaces and emits the frontend bundle.

## Limitations and next step

The dashboard reads a local snapshot at startup. Restart Express to pick up changes. The alert thresholds are fixed and suppress comparisons with insufficient data. With more time, I would validate and tune those thresholds against a longer history and service-specific objectives.

The assignment brief provides [the input dataset](backend/data/service-usage.json) and asks for a public repository submission. The file is included as the supplied assignment input. The brief specifies no separate redistribution license.
