# HireFlow end-to-end integration

## Endpoint map

All paths below are relative to `/api`. The exact body, response, pagination, and status contracts are in [API.md](API.md). “Authenticated” includes either seeded role. The verification column refers to real HTTP requests against an isolated MongoDB replica set unless marked Atlas. The assistant suite substitutes the external LLM response and still runs the actual agent, tools, persistence, and HTTP routes.

| Method and path | Service and consumer | Access | Request and response | Verification |
| --- | --- | --- | --- | --- |
| GET `/health` | Startup smoke check | Public | Returns `{status:"ok"}` | Atlas and browser harness |
| POST `/auth/login` | `login`, sign-in | Public | Email/password → JWT and user | Atlas and browser |
| GET `/auth/me` | `getMe`, session restoration | Authenticated | Bearer token → current user | Atlas and browser |
| GET `/dashboard` | `getDashboard`, dashboard | Authenticated | Counts, stages, recent candidates and role-scoped activity | Atlas and browser |
| GET `/jobs` | `getJobs`, list and job selectors | Authenticated | Search/status/page → job page | Browser and API tests |
| GET `/jobs/:id` | `getJob`, job detail | Authenticated | ID → job | Browser and API tests |
| POST `/jobs` | `createJob`, job drawer | Recruiter | Editable job fields → job | Browser and API tests |
| PATCH `/jobs/:id` | `updateJob`, job drawer | Recruiter | Edited fields → job | Browser and API tests |
| DELETE `/jobs/:id` | `deleteJob`, confirmation | Recruiter | ID → deleted ID or 409 | Browser and API tests |
| GET `/candidates` | `getCandidates`, list, board, job detail | Authenticated | Filters/page → candidate page with job titles | Browser and API tests |
| GET `/candidates/:id` | `getCandidate`, profile | Authenticated | ID → candidate | Browser and API tests |
| POST `/candidates` | `createCandidate`, drawer | Recruiter | Application fields → candidate | Browser and API tests |
| PATCH `/candidates/:id` | `updateCandidate`, drawer | Recruiter | Edited fields → candidate | Browser and API tests |
| PATCH `/candidates/:id/stage` | `updateCandidateStage`, stage controls | Recruiter | Stage → candidate | Browser and API tests |
| DELETE `/candidates/:id` | `deleteCandidate`, confirmation | Recruiter | ID → deleted ID | Browser and API tests |
| POST `/candidates/import` | `importCandidates`, import dialog | Recruiter | Multipart `file` and `jobId` → import report | Browser and API tests |
| GET `/documents` | `getDocuments`, knowledge base | Authenticated | Page → metadata with uploader names where available | Atlas and browser |
| GET `/documents/:id` | `getDocument`, preview and citation drawer | Authenticated | ID → metadata and extracted chunks | Browser and API tests |
| POST `/documents` | `uploadDocument`, upload dialog | Recruiter | Multipart `file` → metadata | Browser TXT/PDF and API tests |
| DELETE `/documents/:id` | `deleteDocument`, confirmation | Recruiter | ID → deleted ID | Browser and API tests |
| POST `/chat` | `sendMessage`, assistant | Authenticated | Message and earlier user turns → answer, citations, optional proposal | Browser with scripted provider. Live provider requires Groq configuration |
| GET `/actions` | `getActions`, outstanding proposals | Recruiter | Page and optional pending status → owned actions | Browser reload and API tests |
| GET `/actions/:id` | `getAction`, approval cards | Recruiter | ID → current action status | Browser and API tests |
| POST `/actions/:id/approve` | `approveAction`, explicit approval | Recruiter | No payload → action and updated candidate | Browser and transaction tests |
| POST `/actions/:id/reject` | `rejectAction`, explicit rejection | Recruiter | No payload → rejected action | Browser and API tests |
| GET `/audit-logs` | `getAuditLogs`, audit page and profile stage history | Recruiter | Page, source, optional candidate ID → real events | Atlas permissions, browser, API tests |

## Request, state, and permissions

The UI calls service adapters through query and mutation hooks. Axios takes its base URL from the client environment and sends the current bearer token on protected calls. Express validates the credentials and role on the server and returns current data. The context restores the user through `/auth/me` before showing protected views. Expired sessions clear the relevant token and queries. Viewers see read-only controls, and a direct mutation or audit request still receives 403. Login uses the account configured in `server/.env` and seeded into MongoDB.

The candidate adapter normalizes `_id` and populated job references while preserving nullable numbers. Job and candidate PATCH forms send edited fields only. Candidate create and updates, CSV imports, and stage changes invalidate the candidate and dashboard families. The board and job-level applicant counts use the same candidate family. Job edits also invalidate candidate displays that use job titles. Document mutations invalidate metadata and previews. Approval refreshes actions, candidates, dashboard and audit. Rejection refreshes actions and the card’s recorded state.

## Demo and verification

1. Sign in as recruiter, create an opening, and add a candidate for that opening. Move the candidate through the pipeline. The stage history and source-filtered audit reflect persisted events.
2. Import the provided messy CSV against a selected job. The preview confirms the file and target. The actual backend parses and normalizes it on submit and returns imported, duplicate, invalid, and normalized counts plus row-level reasons. Dashboard totals reflect committed rows.
3. Upload a TXT or text-based PDF. The document drawer fetches actual chunks. Page references appear when the PDF extractor supplies them. An invalid, empty, or scanned file displays the backend error. Uploads use an indeterminate processing state.
4. With Groq configured, ask which candidates can join within 30 days and what the joining policy requires. The backend limits candidate notice filters to known values and returns evidence for the tool results. The browser only opens validated source objects. A question without evidence produces the backend’s insufficient-information answer.
5. Ask the model to propose a stage change for a named candidate. Observe the untouched candidate record, then click **Approve change** or **Reject**. The browser sends the action ID in the route with an empty body. The API verifies ownership, state, expiry and the candidate version before committing. Repeat, stale and expired attempts cannot re-execute. Refreshing the assistant recovers pending, unexpired actions from MongoDB. For an uncertain request result, the card checks the action endpoint before allowing another decision.
6. Sign out and sign in as Viewer. Verify read-only access and the restricted audit route.

The browser suite also verifies invalid credentials, missing and expired JWTs, unknown records, duplicate applications, an unsupported file, and service failures. API tests exercise stale, expired, unauthorized, repeated and concurrent decisions and transaction rollback. Tests that mutate records use a disposable replica set.

## Limits

Live model output requires `GROQ_API_KEY` and a tool-capable `GROQ_MODEL` in the server environment. With the provider absent, chat returns 503 and the recruitment workflow remains available. LLM orchestration is verified deterministically in tests. The configured provider was unavailable during verification. PDF text extraction requires a text layer. Audit supports candidate and source filters plus pagination, without free-text search in real mode. MongoDB Atlas or a replica set is required for transactions.
