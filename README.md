# HireFlow AI

See [Render deployment](docs/DEPLOYMENT.md) to run the frontend and API as one free service.

HireFlow AI is a recruitment assessment project. The backend signs users in, manages jobs and candidates, imports messy CSVs, retrieves policy documents, and uses Groq tool calling to answer questions and propose stage changes for a recruiter to approve. The frontend and backend install independently.

## Setup

Use Node.js 22.13+ or 24 LTS, npm, and MongoDB Atlas or a local MongoDB replica set. Transactions protect candidate attachments, job deletion, stage history, CSV imports, and AI approvals. For a local single-node development replica set, start MongoDB with `--replSet rs0` and initialize it once with `mongosh --eval "rs.initiate()"`. Use a connection URI that identifies the replica set.

From the repository root, create the environment files if they are missing.

```powershell
if (!(Test-Path client/.env)) { Copy-Item client/.env.example client/.env }
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
```

The server requires `MONGODB_URI` and `JWT_SECRET`. Generate a secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"` and save it in `server/.env`. Enter the seed passwords there before running either seed command. Keep credentials out of Git and browser variables.

| Server setting | Purpose |
| --- | --- |
| `MONGODB_URI` | Required MongoDB URI, including the intended database name |
| `JWT_SECRET` | Required secret of at least 32 UTF-8 bytes |
| `JWT_EXPIRES_IN` | Token lifetime with unit `s`, `m`, `h`, or `d`, default `1d` |
| `PORT`, `NODE_ENV` | Default `5000` and `development` |
| `CLIENT_ORIGIN` | Allowed browser origin, default `http://localhost:5173`. `CLIENT_URL` is accepted as an alias |
| `MONGODB_DNS_SERVER` | Optional DNS resolver IP for Atlas SRV lookup failures |
| `GROQ_API_KEY`, `GROQ_MODEL` | Optional pair. Select a Groq chat model that supports native tool calls and the supplied tool schemas. Chat returns 503 when unconfigured |
| `RECRUITER_EMAIL`, `VIEWER_EMAIL` | Defaults to `recruiter@hireflow.test` and `viewer@hireflow.test` |
| `RECRUITER_PASSWORD`, `VIEWER_PASSWORD` | Required only for seed scripts. Minimum 6 characters and maximum 72 UTF-8 bytes |
| `ACTION_EXPIRY_MINUTES` | Proposal lifetime, default 10 and maximum 60 |
| `AGENT_MAX_ROUNDS` | Tool-call rounds, default and maximum 5 |

From the repository root, use separate terminals to start the backend and frontend.

```powershell
cd server
npm.cmd ci
npm.cmd run seed:demo
npm.cmd run dev
```

Use `npm.cmd run seed:users` instead of `seed:demo` for the two accounts alone. The demo adds four fictional jobs, 18 candidates, and a sample policy. Running it again preserves existing data and user passwords. The messy CSV is a separate manual-import fixture.

```powershell
cd client
npm.cmd ci
npm.cmd run dev
```

The frontend runs at http://localhost:5173 and defaults to the live API at http://localhost:5000/api. Users select **Create an account**, choose Candidate or Recruiter, and enter their own email and password. Both roles enter the app immediately. Candidates browse open jobs, submit applications, and track their own status. Recruiter signup immediately grants access to shared recruitment records, so run this setup in a private workspace. An operator can optionally link a historical application after confirming its owner.

```powershell
npm.cmd run accounts -- link-application candidate@example.com APPLICATION_ID
```

Run this from `server/`. Existing demo accounts keep their roles. Use `npm.cmd start` from `server/` to run without nodemon.

See the [frontend guide](docs/FRONTEND.md) for browser setup and the [integration guide](docs/INTEGRATION.md) for the endpoint mapping and end-to-end walkthrough. Mock mode is available by explicitly setting `VITE_DATA_MODE=mock` in the client environment.

## Use the API

The [API contracts](docs/API.md) cover login, jobs, candidates, CSV, documents, chat, actions, dashboard, and audit logs. Sign in at `POST /api/auth/login` and send the returned JWT as `Authorization: Bearer <token>` on protected requests. Viewers have read-only access, including chat. Recruiters can change records and approve their own proposals.

Upload [messy-candidates.csv](sample-data/messy-candidates.csv) to `POST /api/candidates/import` as multipart `file` plus an existing `jobId`. The report includes imported, duplicate, invalid, and normalized row counts. Its row numbers refer to CSV records, counting the header as row 1. Upload [recruitment-policy.txt](sample-data/recruitment-policy.txt) or a text-based PDF to `POST /api/documents` as multipart `file`.

With Groq configured, send messages such as “Which backend candidates can join within 15 days?” or “How does Mira Vale’s availability compare with the joining policy?” to `POST /api/chat`. Use the returned `sources` to render citations. For a stage change, ask chat to propose “Move Mira Vale for Backend Developer to interview.” Render the returned `pendingAction` and ask the recruiter to confirm. Send an empty body to `POST /api/actions/:id/approve` or `/reject` only when the recruiter clicks the corresponding button. Refresh the candidate after approval.

## Verify

```powershell
cd server
npm.cmd test
Invoke-RestMethod http://localhost:5000/api/health
```

Run the health request while the API is running. Tests use an isolated MongoDB replica set and mock Groq. The first test run may download a MongoDB binary. Set `MONGOMS_SYSTEM_BINARY` to an installed compatible `mongod` executable when offline. Tests use a temporary database and never read the application database URI.

## Architecture and limits

`server/src/app.js` assembles middleware and routes. `server/src/server.js` validates configuration, connects to MongoDB, initializes indexes, and starts the HTTP listener. Controllers handle CRUD and services handle CSV, retrieval, agent orchestration, and approvals. See [DECISIONS.md](DECISIONS.md) for the transaction and citation design.

Retrieval scans stored text chunks and is intended for a small policy corpus. It uses term overlap and can miss paraphrases. Text-based PDFs are supported, and scanned PDFs require separate OCR. An existing citation ID identifies retrieved evidence and does not guarantee that every model claim follows from it. The backend rate and concurrency limits are process-local. CRUD and retrieval remain available while the model provider is unavailable.
