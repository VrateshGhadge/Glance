# Glance

Glance is a 60-minute full-stack take-home. An operations lead has ten minutes each morning to decide which services need attention, using thirty days of data across eight services.

## Assignment

- Core deliverable: a small usage API, a page that displays its data, two or three metrics that support an operational decision, and a service filter.
- Optional stretches: date range and search, an insight that surfaces a change such as a degrading service, and a data-handling test. Favor the core workflow within the timebox.
- The final submission should run with one command after dependency installation. Before publishing, verify the application and document the data handling, any incomplete work, and one thing you would change. The submission brief calls for a public Git repository free of secrets and employer code.
- Part 1 establishes the scaffold, development startup, and raw record contract. Part 2 adds data validation, cleanup, quality reporting, and aggregation. The health route verifies connectivity. The usage API and dashboard belong to later parts.

## Project structure and commands

- Use Node.js 22.18+ on the 22.x line or Node.js 24+, and npm. Run `npm ci` after checkout, then `npm run dev` from the repository root. The root manifest orchestrates the two npm workspaces, each of which declares its own app dependencies. Install and run from the root using the shared lockfile.
- `frontend/` contains the React, TypeScript, Vite, and Tailwind CSS entry point. Vite serves it at `http://127.0.0.1:5173` and proxies `/api` to Express at `http://127.0.0.1:3001`. Use relative `/api` URLs in the frontend.
- `backend/` contains the Express TypeScript entry point. TSX runs it in watch mode during development. `GET /api/health` returns `{"status":"ok"}`.
- `shared/types.ts` defines the raw and processed record types. Runtime validation lives in the backend Zod schema.
- `npm run dev:frontend` and `npm run dev:backend` run the servers separately. `npm run typecheck` checks both apps, shared types, and backend tests. `npm run build` also builds the frontend. `npm test` runs the backend Vitest suite.
- Add frontend components, hooks, and utilities under `frontend/src/components/`, `frontend/src/hooks/`, and `frontend/src/lib/` as they are needed. Add backend routes, data handling, and Zod schemas under `backend/src/routes/`, `backend/src/services/`, and `backend/src/schemas/`. Put data-handling tests in `backend/tests/`.
- Keep the checked-in JSON as the data source. Keep infrastructure and dependencies small. Avoid databases, authentication, and AI integrations.
- Use `design/Main.dc.html` as the frontend reference. It shows the layout, typography, controls, and chart treatments. Its embedded data and logic belong to the mockup. Use the source JSON for implementation. Add shadcn/ui components, a Recharts or Evil Charts visualization, and a Logoipsum mark when implementing the dashboard.

## Source data audit

`backend/data/service-usage.json` is an array of 241 daily records. It covers every calendar date from 2026-10-01 through 2026-10-30. All records have the same seven fields.

| Field | Source shape |
| --- | --- |
| `date` | Calendar date string in YYYY-MM-DD format |
| `service`, `region` | Service and deployment region strings |
| `requests`, `errors` | Integer daily counts, with errors less than or equal to requests in every row |
| `p95_ms` | Daily 95th-percentile latency in milliseconds, nullable |
| `cost_usd` | Reported daily cost in US dollars, including one negative value |

| Region | Services |
| --- | --- |
| `ap-south-1` | `auth-api`, `payments-api`, `notifications`, `web-gateway`, `ledger` |
| `ap-southeast-1` | `search` |
| `eu-west-1` | `reports` |
| `us-east-1` | `media-resize` |

There are nine literal service labels and eight after case-insensitive comparison. The processor retains 239 of 240 expected service-days.

- The identical October 12 `payments-api` rows count once.
- On October 19, `Payments-API` (588,035 requests) conflicts with the canonical `payments-api` observation (95,398 requests). The processor retains the canonical row and reports the variant as excluded. The identity of the variant is unverified, so the `web-gateway` observation for that day remains missing.
- Two latency values are missing, for `media-resize` on October 5 and `auth-api` on October 15. Both observations remain available with null latency.
- `search` reports `-130.28` USD on October 9. The processor treats unexplained negative values as unavailable recorded spend until they can be confirmed as credits or corrections. The warning preserves the original amount, and the processed observation retains its traffic, errors, and latency.
- The October 25 `ledger` row appears after October 26 rows. Processed records and daily statistics are sorted by date.
- For `search`, the error rate rises from 0.63% in the first seven days to 2.70% in the last seven days. Median daily p95 rises from 227 ms to 1,102 ms. Both weeks' observations are retained.

## Processing and aggregation

- `loadServiceUsage` reads the original JSON using a module-relative path. `processServiceUsage` also accepts an in-memory value for reuse and tests. Non-array input and malformed JSON fail at the dataset level. Individual schema failures are excluded with the original record, one-based source position, and validation issues. Counts must be non-negative integers, errors cannot exceed requests, and present latency must be non-negative. Missing latency may be null or omitted.
- Valid rows are compared across all source fields for exact duplicates. Service labels are trimmed and lowercased, with changes reported. Observations are grouped by normalized service and calendar date. Equivalent observations count once. A consistent canonical-label observation takes precedence over conflicting variants. If the preferred candidates still disagree, the entire group is excluded and the service-day is reported missing. Excluded rows retain their source data and reference the matching or retained source row when available.
- Coverage is inferred from validated service labels and every UTC calendar day between the earliest and latest validated dates. The processor lists missing service-days separately and creates no replacement records. Dates or services entirely outside the observed bounds require an explicit coverage definition.
- `summarizeUsage`, `summarizeByService`, and `summarizeByDay` share the same aggregation rules. Add requests and errors, then divide total errors by total requests and multiply by 100. Add usable cost values and round the total to USD cents. Average the available daily service p95 values with equal weight per observation. This is an average of daily p95 values. Computing a period-wide p95 requires the underlying latency distribution.
- Empty groups have zero additive totals. Error rate is null when requests total zero, and average daily p95 is null when no latency is available. Statistics include record, cost, and latency counts so consumers can distinguish missing metrics from measured zeroes. Service and daily groupings contain only retained observations.
- Verified dataset totals are 44,229,319 requests, 167,518 errors, a 0.3787487662% overall error rate, $16,713.25 recorded spend across 238 cost observations, and a 295.9156118 ms average of 237 daily p95 observations. The source file is preserved byte for byte.
