# Deploy HireFlow to Render

HireFlow uses one Free Node web service on Render. Express serves the React build and `/api` from the same HTTPS origin. Atlas stores the records and supports the transactions used by job changes and application approvals. Groq is optional. Render can put an idle Free service to sleep after 15 minutes, so the next request can take about a minute. [Render Free limits](https://render.com/docs/free)

## Before deploying

- Use an Atlas database for the deployment. For a public assessment demo, use a separate database with fictional records and a dedicated database user. Include the database name in the Atlas URI. Add the Render service's outbound ranges to the Atlas project IP access list. The service details page lists them under **Connect → Outbound**. [Connect Render to MongoDB Atlas](https://render.com/docs/connect-to-mongodb-atlas)
- Keep `server/.env` and `client/.env` local. Render generates a new JWT secret. Use a rotated Groq key if you enable AI. Add it only in the service's **Environment** settings as `GROQ_API_KEY`.
- Public signup creates Candidate accounts. Recruiter signup is disabled on the Blueprint because Recruiters can access shared applicant records. Seed a recruiter in the target Atlas database using the existing script and your own chosen credentials. Do this from a trusted local terminal with the deployment URI and private seed values in the terminal environment. The script preserves existing accounts and passwords. Add your local outbound IP in Atlas if you run the seed from your machine.

## Deploy

1. Review and commit the deployment files, then push the commit to your repository.
2. In the Render dashboard, select **New → Blueprint**, connect the repository, and select the branch containing `render.yaml`. Set `MONGODB_URI` when prompted. Render selects the Free plan, builds both packages from the repository root, and generates the JWT secret. [Render Blueprints](https://render.com/docs/infrastructure-as-code)
3. Allowlist Render's outbound ranges in Atlas. If the first startup fails before the Atlas allowlist is ready, retry the deploy from the Render dashboard after adding them.
4. Open the service URL and check `/api/health`. Sign in as the seeded Recruiter, and refresh a route such as `/dashboard` to verify the React routing fallback.
5. To enable AI, set `GROQ_API_KEY` on the Render service and redeploy. The Blueprint sets `GROQ_MODEL=openai/gpt-oss-20b`. Recruitment workflows work without the key.

### Optional local seed against Atlas

Run from `server/` in PowerShell. These environment variables apply to the current shell. Enter private values privately in your own terminal.

```powershell
$env:MONGODB_URI = '<deployment Atlas URI with database name>'
$env:JWT_SECRET = (node -p "require('node:crypto').randomBytes(32).toString('hex')")
$env:RECRUITER_EMAIL = '<your recruiter email>'
$env:VIEWER_EMAIL = '<your demo viewer email>'
$env:RECRUITER_PASSWORD = '<your recruiter password>'
$env:VIEWER_PASSWORD = '<your demo viewer password>'
npm.cmd run seed:users
```

Use `npm.cmd run seed:demo` instead to seed the fictional jobs, candidates, and policy document too. The seed-only local JWT value does not have to match Render's generated secret. Close the terminal afterwards to discard the overrides.

## Manual setup

If you create a Web Service manually, leave the root directory at the repository root. Use the build and start commands and the environment values in `render.yaml`. Set a strong random `JWT_SECRET` and the Atlas `MONGODB_URI` in Render. Use `/api/health` as the health check. Render supplies `PORT` and `RENDER_EXTERNAL_URL`, which the server uses for binding and the default browser origin. [Render web services](https://render.com/docs/web-services)
