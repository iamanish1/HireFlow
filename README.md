# HireFlow AI

HireFlow AI is a recruitment management project for the Defitex Agentic AI Full Stack Developer technical assessment. This phase establishes the workspace, dashboard shell, API and database startup.

## Local development

Use Node.js 22.13+ or Node.js 24 LTS, npm, and a running local or hosted MongoDB instance. Run commands from the repository root.

```powershell
npm install
Copy-Item client/.env.example client/.env
Copy-Item server/.env.example server/.env
```

Set `MONGODB_URI` in `server/.env` if you use a hosted database or a different local address. The example points to a local database named `hireflow`. Set `CLIENT_ORIGIN` to the browser app's origin and `VITE_API_BASE_URL` to the API URL ending in `/api` if you change hosts or ports. Vite exposes `VITE_` variables to browser code, so keep credentials in the server environment.

```powershell
npm run dev
```

Open http://localhost:5173. The dashboard displays the API connection status. Use `npm run dev:client` and `npm run dev:server` to run each process separately. Use `npm start` to run the API without nodemon.

## Verification

```powershell
npm run build
npm test
Invoke-RestMethod http://localhost:5000/api/health
```

Run the last command while the API is running. A successful response is `{"status":"ok"}`. This endpoint checks HTTP liveness. Server startup requires a MongoDB connection. Supertest exercises the Express app independently of that connection.

## Structure

- `client/` is a React and Vite workspace. Tailwind's Vite plugin provides theme utilities, React Router handles navigation, and a shared Axios instance handles HTTP requests.
- `server/src/app.js` builds the Express app with JSON parsing, Helmet, CORS, routes, and JSON error handling.
- `server/src/server.js` validates environment variables, connects via Mongoose, and starts listening. Routes delegate to controllers. The `models`, `services`, and `utils` directories are reserved for later phases.
- `server/test/` covers health, unknown routes, and invalid JSON using Vitest and Supertest.
