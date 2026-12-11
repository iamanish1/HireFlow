# HireFlow API

Base URL for development is `http://localhost:5000/api`. Except for health and login, send `Authorization: Bearer <token>`. “Any” means either authenticated role. JSON requests use `Content-Type: application/json`. Omit the body for routes without one. Object IDs are 24 hexadecimal characters.

## Response formats

- Successful requests return `{ "success": true, "data": ... }` with status 200, or 201 for a newly created CRUD record. Login and health use the formats below.
- Paginated requests return `{ "success": true, "data": [], "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }`. `page` defaults to 1 and accepts 1–10,000. `limit` defaults to 20 and accepts 1–100.
- Errors return `{ "success": false, "message": "..." }`. Common statuses are 400 invalid input, 401 invalid or missing credentials, 403 role denied, 404 missing resource, 409 duplicate or state conflict, 410 expired action, 413 body or file too large, 429 rate limited, 500 unexpected failure, and 503 provider or required MongoDB capability unavailable.
- Dates are ISO 8601 strings. MongoDB records use `_id`. User, action and citation DTOs use `id`.

## Endpoints

| Method and path | Role | Request | Response data |
| --- | --- | --- | --- |
| GET `/health` | Public | — | `{"status":"ok"}` |
| POST `/auth/login` | Public | `{email,password}` | Top-level `{success:true,token,user:{id,name,email,role}}` |
| POST `/auth/register` | Public | `{name,email,password,role}`, with `role` set to `candidate` or `recruiter` | 201 with a JWT and the selected account role |
| GET `/auth/open-jobs` | Candidate | `page`, `limit` | Paginated open jobs with role details |
| GET `/auth/applications` | Candidate | — | Own applications with job title, stage, and application date |
| POST `/auth/applications` | Candidate | `{jobId}` | 201 with application ID, job ID, and stage. Closed or missing jobs return 404. Duplicate applications return 409 |
| GET `/auth/me` | Any | — | `{id,name,email,role}` |
| GET `/jobs` | Any | `page`, `limit`, optional `search` (title/department), `status` | Paginated jobs |
| GET `/jobs/:id` | Any | — | Job |
| POST `/jobs` | Recruiter | Job fields below | Created job |
| PATCH `/jobs/:id` | Recruiter | One or more job fields | Updated job |
| DELETE `/jobs/:id` | Recruiter | — | `{id}`. Returns 409 while linked candidates exist |
| GET `/candidates` | Any | `page`, `limit`, optional `search` (name/email), `jobId`, `stage`, `skills` (comma-separated, all match), `maxNoticePeriodDays` | Paginated candidates with `jobTitle` |
| GET `/candidates/:id` | Any | — | Candidate with `jobTitle` |
| POST `/candidates` | Recruiter | Candidate fields below | Created candidate |
| PATCH `/candidates/:id` | Recruiter | One or more candidate fields | Updated candidate |
| PATCH `/candidates/:id/stage` | Recruiter | `{stage}` | Updated candidate |
| DELETE `/candidates/:id` | Recruiter | — | `{id}` |
| POST `/candidates/import` | Recruiter | Multipart `file` and `jobId` | Import report below |
| GET `/documents` | Any | `page`, `limit` | Paginated document metadata |
| GET `/documents/:id` | Any | — | Document metadata and extracted chunks |
| POST `/documents` | Recruiter | Multipart `file` only | Created document metadata |
| DELETE `/documents/:id` | Recruiter | — | `{id}` |
| POST `/chat` | Any | `{message,history?}` | Chat response below |
| GET `/actions` | Recruiter | `page`, `limit`, optional `status=pending` | Paginated actions owned by requester. Pending filter excludes expired proposals |
| GET `/actions/:id` | Recruiter | — | Owned action |
| POST `/actions/:id/approve` | Recruiter | No body or `{}` | `{action,candidate}` |
| POST `/actions/:id/reject` | Recruiter | No body or `{}` | `{action}` |
| GET `/dashboard` | Any | — | Dashboard object below |
| GET `/audit-logs` | Recruiter | `page`, `limit`, optional `candidateId` and `source=manual\|ai` | Paginated audit events |

## Jobs and candidates

Job create requires `title`. Optional fields are `description`, `department`, `location`, `employmentType`, `skills` (string array), and `status`. Employment types are `full-time`, `part-time`, `internship`, and `contract`. Statuses are `draft` (default), `open`, and `closed`. Returned jobs add `_id`, `createdBy`, `createdAt`, and `updatedAt`.

Candidate create requires `name`, `email`, and `jobId`. Optional fields are `phone`, `skills`, `experienceYears` (nonnegative number or null), `noticePeriodDays` (nonnegative integer or null), `currentCompany`, `location`, `stage`, and `notes`. Stages are `applied` (default), `screening`, `interview`, `offer`, `hired`, and `rejected`. Returned candidates add `_id`, `createdBy`, `createdAt`, and `updatedAt`. Read endpoints include `jobTitle`. A null notice period means unknown and is excluded by availability filters. Duplicate email/job pairs return 409. A nonexistent linked job returns 404. Unsupported JSON fields return 400.

## Uploads

CSV accepts UTF-8 comma-delimited files up to 2 MiB and 1,000 data records. It recognizes common aliases such as `full_name`, `email_address`, `mobile`, `notice_period`, and `status`. Immediate joining, weeks, and months are converted to days. Blank or unknown notice periods become null. Duplicate and invalid rows are reported without blocking other valid rows.

```json
{"success":true,"data":{"totalRows":3,"imported":1,"duplicates":1,"invalid":1,"normalizedRows":1,"errors":[{"row":3,"reason":"Duplicate application"},{"row":4,"reason":"Invalid email address"}]}}
```

`normalizedRows` counts imported records with normalization. Row numbers refer to logical CSV records, starting with the header as 1. Blank records are skipped.

Documents accept UTF-8 TXT and text-based PDF up to 5 MiB. Metadata includes `_id`, `filename`, `mimeType`, `size`, `chunkCount`, `uploadedBy`, `createdAt`, and `updatedAt`. List and detail include `uploadedByName` when the user exists. Detail adds `chunks` with `chunkId`, `chunkIndex`, `text`, and `pageNumber` when the PDF extractor supplies it. Chat citations use the same chunk IDs. PDF extraction is limited to 100 pages, 200,000 normalized characters, and 250 chunks. Unsupported, empty, invalid, or scanned PDFs return 400. Size or extraction limits return 413.

## Chat and approvals

`message` accepts up to 2,000 characters. Optional `history` is an array of up to six earlier user messages, each up to 1,200 characters. Send earlier user text only. The backend controls system, assistant and tool messages used during each request.

```json
{"success":true,"data":{"answer":"Mira Lake has a notice period of 15 days.","sources":[{"id":"candidate:123456789012345678901234","type":"candidate","label":"Mira Lake","recordId":"123456789012345678901234","excerpt":"Stage: screening. Notice period: 15 days"}],"pendingAction":null}}
```

Source types are `candidate`, `job`, `document`, and `pipeline`. Inline citations such as `[1]` index the returned sources starting from one. Document sources add `chunkId` and optionally `pageNumber` for verified PDF pages. All-pipeline sources omit `recordId`. A proposal adds a `pendingAction` with `id`, `type` (`update_candidate_stage`), `candidateId`, `candidateName`, `currentStage`, `proposedStage`, `status`, `expiresAt`, `createdAt`, `updatedAt`, and `executedAt` when approved.

Show the exact proposed transition and expiry before allowing approval. Approve and reject take only the action ID in the URL. Attempts by another recruiter return 404. An expired action returns 410. A previously resolved or stale action returns 409. Approval returns the updated candidate; rejecting returns the action alone.

## Dashboard and audit

Dashboard data includes `totalJobs`, `openJobs`, `totalCandidates`, `interviews`, `hired`, `stageCounts` (one count per candidate stage), `recentCandidates`, and `recentActivity`. Recruiters see recent audit entries; viewers receive an empty activity array. Audit entries include `_id`, optional `actionId`, `userId`, `candidateId`, `actionType`, `before: { stage }`, `after: { stage }`, `source` (`manual` or `ai`), and `timestamp`.
