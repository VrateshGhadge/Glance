# Glance

Glance is a 60-minute full-stack take-home. An operations lead has ten minutes each morning to decide which services need attention, using thirty days of data across eight services.

## Assignment

- Core deliverable: a small usage API, a page that displays its data, two or three metrics that support an operational decision, and a service filter.
- Optional stretches: date range and search, an insight that surfaces a change such as a degrading service, and a data-handling test. Favor the core workflow within the timebox.
- The final submission should run with one command after dependency installation. Before publishing, verify the application and document the data handling, any incomplete work, and one thing you would change. The submission brief calls for a public Git repository free of secrets and employer code.
- Part 1 establishes the scaffold, development startup, and raw record contract. The health route verifies connectivity. Dashboard implementation belongs to a later part.

## Project structure and commands

- Use Node.js 22.18+ on the 22.x line or Node.js 24+, and npm. Run `npm ci` after checkout, then `npm run dev` from the repository root. The root manifest orchestrates the two npm workspaces, each of which declares its own app dependencies. Install and run from the root using the shared lockfile.
- `frontend/` contains the React, TypeScript, Vite, and Tailwind CSS entry point. Vite serves it at `http://127.0.0.1:5173` and proxies `/api` to Express at `http://127.0.0.1:3001`. Use relative `/api` URLs in the frontend.
- `backend/` contains the Express TypeScript entry point. TSX runs it in watch mode during development. `GET /api/health` returns `{"status":"ok"}`.
- `shared/types.ts` defines the raw record type for both apps. Keep runtime validation in the backend using Zod when ingestion is added.
- `npm run dev:frontend` and `npm run dev:backend` run the servers separately. `npm run typecheck` checks both apps and the shared type, `npm run build` also builds the frontend, and `npm test` runs the Vitest suite once tests are added.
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

There are nine literal service labels and eight after case-insensitive comparison. The audit found 239 distinct date, case-insensitive service, and region combinations out of 240 expected.

- Exact duplicate on October 12 for `payments-api`. Count identical rows once when adding ingestion.
- On October 19, `Payments-API` conflicts with an existing `payments-api` record (588,035 vs. 95,398 requests). The same day has no `web-gateway` row. Flag the conflict and retain the canonical spelling's row for this dataset. The variant resembles gateway traffic but its identity is unverified. Leave the gateway day missing.
- Missing p95 on October 5 for `media-resize` and October 15 for `auth-api`. Preserve null latency and keep the other metrics available.
- Reported cost is `-130.28` USD for `search` on October 9. Flag it and leave it out of spend totals until its meaning is confirmed. Keep the other metrics available.
- The October 25 `ledger` row appears after October 26 rows. Sort by date when presenting time-series data.
- For `search`, the error rate rises from 0.63% in the first seven days to 2.70% in the last seven days. Median daily p95 rises from 227 ms to 1,102 ms. Preserve those observations for analysis. A daily p95 cannot be combined into a true period-wide p95 without the underlying latency distribution.

These are audit findings and proposed handling for the data implementation. The checked-in source is preserved as supplied.
