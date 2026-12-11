# HireFlow AI frontend

## Run the prototype

The frontend is a standalone npm project. Use Node.js 22.13+ on the Node 22 release line, or Node.js 24 LTS. Install and start it from the repository root in PowerShell.

```powershell
cd client
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

Open http://localhost:5173. Use **Recruiter** or **Viewer** on the login page. The demo works without MongoDB, a running API, or a Groq key. Use the account menu to sign out and switch roles.

| Environment variable | Purpose |
| --- | --- |
| `VITE_DATA_MODE=mock` | Default mode for this phase. Uses the local demo service |
| `VITE_DATA_MODE=api` | Selects the Axios adapters for a later integration phase |
| `VITE_API_BASE_URL=http://localhost:5000/api` | Backend base URL, including `/api` once |

## Routes and layout

| Route | Screen | Access |
| --- | --- | --- |
| `/login` | Sign-in and demo-account chooser | Public |
| `/dashboard` | Live mock counts, pipeline distribution, candidates, and recruiter activity | Signed in |
| `/jobs`, `/jobs/:id` | Searchable jobs and job detail with applicants tab | Signed in |
| `/candidates`, `/candidates/:id` | Filterable applications, profiles, and recruiter forms | Signed in |
| `/pipeline` | Six-stage board, job filter, search, and recruiter stage changes | Signed in |
| `/documents` | Knowledge base metadata, upload, preview, and deletion | Signed in |
| `/assistant` | Conversational workspace with evidence and approval cards | Signed in |
| `/audit-logs` | Candidate stage-change history | Recruiter |
| `/403`, unmatched routes | Access-restricted and not-found states | Protected shell |

The application shell holds the sidebar, breadcrumbs, and account menus. It collapses on desktop and switches to a modal navigation drawer on smaller screens. Tables and the pipeline scroll within their own regions. Keyboard users can move a candidate from the card menu without dragging.

## Architecture and conventions

- `src/index.css` holds Tailwind 4 theme tokens for the indigo brand, slate surfaces, and functional status colors. Inter Variable is bundled locally. The logo SVG is also the favicon.
- `src/components/ui.jsx` holds shared controls, tables, pagination, loading and empty states, and native dialog primitives. Feature components compose those controls with React Hook Form, Zod, Lucide, and Sonner.
- `src/context/AuthContext.jsx` restores the current account and coordinates authentication with cache lifetime. App routes guard authentication and the audit role. Recruiter-specific controls also check permissions at the point of use.
- `src/hooks/data.js` owns TanStack Query keys, pagination, and mutation invalidation. The pipeline retrieves every matching page at 100 records per request. Dashboard counts and details refresh from the same data source after mutations.
- `src/services/index.js` selects the data adapter. Pages and components use service functions through query and mutation hooks. `src/services/real.js` maps operations to the [backend contract](API.md); Axios adds the bearer token and clears the session on a protected 401. FormData delegates boundary generation to the browser.
- `src/services/mock/` holds fixtures, the versioned browser database, CSV normalization, and the simulated assistant. The database starts with two fictional users, five jobs, 24 candidates, three sample policies, stage-change events, and one resolved proposal tied to its audit event. Recruiter mutations persist in `localStorage` on the current origin. Mock conversations and both session modes use separate `sessionStorage` keys. To reset the demo, clear this origin’s site data in browser developer tools.

## Demonstrate the workflow

1. Sign in as **Recruiter** and create an opening or edit an existing job. Jobs with applications return a conflict on deletion.
2. Import the sample CSV from the candidates or dashboard dialog. Choose a job, review the file, and inspect the counts and row issues. The review step verifies file-level inputs. Row parsing runs on import.
3. Upload a TXT policy to inspect extracted chunks, or open the seeded policies. A PDF upload in the prototype stores metadata after checking the signature. PDF text extraction requires API mode.
4. In the assistant, ask “Which candidates can join within 30 days?” or “Find candidates who meet our joining requirements.” The simulated assistant queries the current demo database and cites the records it used.
5. Ask “Move Mira Vale to offer.” Inspect the proposal and source. Sending “approve” in chat leaves the record unchanged. Only **Approve change** executes the persisted proposal. A rejected, expired, previously processed, or stale proposal cannot update a candidate. Successful changes appear in the audit log.
6. Sign out and sign in as **Viewer** to check read-only controls and restricted audit access.

The mock assistant supports representative query patterns and returns an insufficient-information response for unsupported questions. In API mode, the assistant renders server-provided Markdown with raw HTML and remote images disabled. Only references in the supplied source list are interactive. API mode retains conversation text in memory.

## API integration checklist

1. Start the existing backend against Atlas or a replica set. Configure `JWT_SECRET`, recruiter/viewer accounts, and the frontend origin. Configure both Groq settings to enable chat.
2. In the client environment, set the API base URL and select `VITE_DATA_MODE=api`. Restart Vite. Sign in with the seeded backend accounts.
3. Smoke-test login and session restoration, list filters, CRUD conflicts, paginated pipeline data, multipart CSV/TXT/PDF handling, real citations, approval and rejection, and role restrictions. API mode was prepared for this phase. Browser verification used mock mode.
4. Keep authorization in the backend. The live bearer token is stored in tab-scoped `sessionStorage` for reload recovery, so JavaScript executing on the same origin can read it. A future HttpOnly cookie flow would require backend support and an associated CSRF design.

The backend returns PDF/TXT document metadata from document detail endpoints. In API mode, the preview uses actual extracted excerpts supplied with assistant citations. Audit currently accepts only page and limit in API mode and returns user and candidate IDs, so audit name search, source filtering, and candidate-scoped stage history are available in mock mode. The API adapter displays IDs when names are absent. Recent dashboard experience and notice cells display their missing-value labels when omitted by the backend summary.

## Verification commands

```powershell
cd client
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

You can set `HIREFLOW_BROWSER` to an existing Chromium executable and skip the Playwright download. Browser tests run a separate Vite process in mock mode on port 5188. Set `HIREFLOW_PREVIEW=1` after building in mock mode to test against the production bundle. Set `HIREFLOW_SCREENSHOTS` to a local directory to save desktop and mobile review screenshots. The suite covers all primary screens at 1440, 1280, 1024, 768, and 390 pixels plus representative recruiter and viewer workflows.
