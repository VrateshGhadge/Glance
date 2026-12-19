# Glance

Glance is a service operations dashboard take-home. The current scaffold runs a React frontend and an Express API with a health endpoint.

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
| `frontend/` | React, Vite, and Tailwind CSS workspace |
| `backend/` | Express workspace and the supplied dataset in `backend/data/` |
| `shared/` | TypeScript types used across workspaces |
| `design/` | Supplied dashboard mockup |

Run `npm run build` to type-check both workspaces and build the frontend. See [AGENTS.md](AGENTS.md) for the assignment, development commands, and dataset audit.
