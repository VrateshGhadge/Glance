# Glance

Glance is a service operations dashboard for reviewing daily traffic, errors, latency, and recorded infrastructure spend. It highlights services that meet the operational alert thresholds and shows how source data issues affect coverage.

## Run locally

Use Node.js 22.18+ on the 22.x line or Node.js 24+, and npm. From the repository root, run:

```sh
npm ci
npm run dev
```

Open the [frontend](http://127.0.0.1:5173/) or check the [proxied health endpoint](http://127.0.0.1:5173/api/health). The Express server listens on port 3001.

## Project layout

| Path | Role |
| --- | --- |
| `frontend/` | React, Vite, Tailwind CSS, shadcn/ui, and Recharts workspace |
| `backend/` | Express workspace and the supplied dataset in `backend/data/` |
| `shared/` | TypeScript types used across workspaces |
| `design/` | Supplied dashboard mockup |

Run `npm run build` to type-check both workspaces and build the frontend. Run `npm test` to verify data handling and operational insights. See [AGENTS.md](AGENTS.md) for the assignment, development commands, and dataset audit.
