# HireFlow AI frontend

## Run the application

Use Node.js 22.13+ on the Node 22 release line, or Node.js 24 LTS. Start the server and seed the configured recruiter/viewer accounts using the [README](../README.md). In a separate PowerShell terminal at the repository root, run:

```powershell
cd client
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

Open http://localhost:5173 and sign in with the seeded account. The normal application uses the Express API. It displays a connection error if the API is unreachable. For an isolated design demo, set `VITE_DATA_MODE=mock` and restart Vite. The two modes use separate session keys.

| Client variable | Purpose |
| --- | --- |
| `VITE_DATA_MODE=api` | Default. Uses Express and MongoDB through Axios |
| `VITE_DATA_MODE=mock` | Explicitly loads the synthetic demo service |
| `VITE_API_BASE_URL` | Defaults to `http://localhost:5000/api`. The Axios client normalizes the trailing prefix |
| `VITE_CHAT_TIMEOUT_MS` | Optional chat deadline in milliseconds. Defaults to 35,000 |
| `VITE_UPLOAD_TIMEOUT_MS` | Optional CSV and document upload deadline. Defaults to 60,000 |

Only browser settings belong in `VITE_` variables. Keep MongoDB, JWT signing, and Groq settings in `server/.env`.

## Routes and components

| Route | Screen | Access |
| --- | --- | --- |
| `/login` | Sign-in | Public |
| `/dashboard` | Recruitment counts, stages, recent applicants, and recruiter activity | Signed in |
| `/jobs`, `/jobs/:id` | Job list and job detail with applicants tab | Signed in |
| `/candidates`, `/candidates/:id` | Filterable applications and profiles | Signed in |
| `/pipeline` | Six-stage candidate board | Signed in |
| `/documents` | Knowledge base, document details and extracted text | Signed in |
| `/assistant` | Conversational workspace with citations and proposals | Signed in |
| `/audit-logs` | Candidate stage-change history | Recruiter |
| `/403`, unmatched routes | Access-restricted and not-found states | Protected shell |

Tailwind 4 tokens, bundled Inter, and Lucide icons preserve the existing design. The shell provides desktop collapse, mobile drawer navigation, breadcrumbs, and an account menu. Native dialogs, shared controls, form validation, and query states live in `src/components`. The pipeline and tables scroll within their regions. Recruiters can change a stage by dragging or selecting it from a card menu.

## Runtime structure

- `src/context/AuthContext.jsx` validates a saved session with `/auth/me` before rendering protected pages. The backend supplies the role and enforces authorization. Logout clears the token and TanStack Query cache, and unmounts the assistant’s live conversation state. A protected 401 clears only the session associated with the rejected request.
- `src/services/index.js` selects the adapter. A real-mode production build excludes the mock service. `src/services/real.js` maps to the [backend contract](API.md). Axios normalizes errors, inserts bearer tokens, and lets the browser set multipart boundaries. The candidate adapter keeps populated job references and nullable experience and availability consistent for presentation.
- `src/hooks/data.js` owns query keys and mutation invalidation. Pipeline and job detail statistics fetch all matching pages at up to 100 candidates per request. Changes refresh the relevant query families.
- The live JWT is stored in tab-scoped `sessionStorage` for reload recovery. JavaScript executing on the same origin can read it. The application renders chat Markdown without raw HTML, remote images, or arbitrary links. A future HttpOnly cookie flow would require backend support and a CSRF design.
- API-mode chat turns are kept in memory. Recruiters can recover outstanding proposals from the server after refreshing or opening a new conversation. Claiming approval from chat text has no effect. The UI sends a dedicated approval or rejection request and checks authoritative action state after errors.

## Tests

```powershell
cd client
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
npm.cmd run test:api
```

Set `HIREFLOW_BROWSER` to an existing Chromium executable to use it instead of downloading a browser. `test:e2e` explicitly runs mock mode on port 5188. `test:api` starts an isolated replica-set database, a real Express API on 5190, and a real-mode Vite client on 5191. It injects a deterministic LLM provider only in the fixture process. Set `MONGOMS_SYSTEM_BINARY` to an installed MongoDB executable if downloads are unavailable. The [integration guide](INTEGRATION.md) documents coverage and provider limitations.
