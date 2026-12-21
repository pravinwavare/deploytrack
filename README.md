# DeployTrack

DeployTrack is a MERN-stack application for small development teams to keep service information and deployment history in one place. Users can register services, record releases, track service health, and review deployment statistics.

## Problem

Release details are often scattered across chat messages and spreadsheets. That makes it hard to see which services exist, what happened during a release, and whether deployments are succeeding. DeployTrack provides a user-specific dashboard and searchable records for this information.

## Features

- Register and log in with validated credentials.
- Create, edit, search, filter, paginate, and delete services.
- Track service environment (`dev`, `staging`, `prod`) and health (`healthy`, `degraded`, `down`).
- Record deployment version, status (`success`, `failed`, `rolled-back`), notes, and time.
- Filter and paginate deployment history.
- View service counts, deployment totals, success rate, failures, and five recent deployments.
- Protect API routes and restrict service and deployment access to their owner.
- Use responsive pages with loading, error, retry, and empty states.

DeployTrack records deployment information; it does not deploy applications or connect to a CI/CD provider.

## Technology

| Area | Technologies |
|---|---|
| Frontend | React 19, Vite 8, React Router, Axios, plain CSS |
| Backend | Node.js, Express 5, Mongoose |
| Database | MongoDB |
| Authentication | JSON Web Tokens, bcryptjs |
| Validation | Joi |
| Tests | Jest, Supertest, Vitest, Testing Library |

## Architecture

```text
React pages and auth context
        |
        | Axios JSON requests with Bearer JWT
        v
Express routes -> auth and validation middleware -> controllers
                                                   |
                                                   | Mongoose
                                                   v
                                                MongoDB
```

The frontend handles presentation and navigation. The API owns validation, authentication, authorization, and data access. MongoDB stores users, services, and deployments as separate documents linked with ObjectId references.

## Project Structure

```text
deploytrack/
  client/
    src/
      components/       # Navigation and protected-route components
      context/          # Authentication state and session verification
      pages/            # Login, registration, dashboard, services, deployments
      api.js            # Axios client, token interceptor, API URL validation
      authStorage.js    # Browser storage helpers and in-memory fallback
    package.json
  server/
    config/             # Environment and JWT configuration checks
    controllers/        # API request handlers
    middleware/         # Authentication, rate limiting, validation, errors
    models/             # User, service, and deployment schemas
    routes/             # Express API routes
    validators/         # Joi request schemas
    tests/              # Jest and Supertest API tests
    app.js              # Express app factory and route registration
    server.js           # Environment loading, DB connection, startup
    package.json
  docs/
    CODE0_USAGE.md      # Project-owner Code0 activity record
    screenshots/        # Manual screenshot capture checklist
```

## Data Model

- **User:** name, unique normalized email, bcrypt-hashed password, timestamps.
- **Service:** name, environment, optional repository URL, health status, and `createdBy` user reference.
- **Deployment:** service reference, version, status, notes, and `deployedBy` user reference.

Service deletion also removes that owner's deployments associated with the service.

## Prerequisites

- Node.js `^20.19.0` or `>=22.12.0` (required by the installed Vite version).
- npm.
- A MongoDB instance, local or hosted.

## Setup

From the repository root, install each package and create local environment files from the examples. If a local `.env` already exists, preserve it rather than overwriting it.

```powershell
Set-Location server
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Set these variables in `server/.env`:

| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection URI |
| `JWT_SECRET` | Random secret of at least 32 bytes |
| `PORT` | API port; defaults to `5000` |
| `CLIENT_URL` | Exact frontend origin; defaults to localhost in development and is required in production |

Then configure the client:

```powershell
Set-Location ..\client
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Set `VITE_API_URL` in `client/.env` to the API base URL, for example `http://localhost:5000/api` for local development. Production builds require an explicit API URL.

Never commit `.env` files or share their contents. URL-encode special characters in credentials embedded in a MongoDB URI.

## Run Locally

Start the backend in one terminal:

```powershell
Set-Location server
npm run dev
```

Start the frontend in another terminal:

```powershell
Set-Location client
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). The backend health endpoint is `http://localhost:5000/api/health`.

## API

All responses use JSON. Successful resource operations generally return `{ "success": true, "data": ... }`; registration and login return `success`, `token`, and `user`. Validation errors return HTTP 400 with an `errors` array. Authentication and ownership failures return appropriate 401/404 responses.

| Method | Endpoint | Authentication | Description |
|---|---|---:|---|
| GET | `/api/health` | No | API health check |
| POST | `/api/auth/register` | No | Create account |
| POST | `/api/auth/login` | No | Authenticate and return a JWT |
| GET | `/api/auth/me` | Bearer JWT | Verify token and return current user |
| GET | `/api/services` | Bearer JWT | List services |
| POST | `/api/services` | Bearer JWT | Create service |
| GET | `/api/services/:id` | Bearer JWT | Read an owned service |
| PUT | `/api/services/:id` | Bearer JWT | Update an owned service |
| DELETE | `/api/services/:id` | Bearer JWT | Delete an owned service and its deployments |
| GET | `/api/deployments` | Bearer JWT | List deployment history |
| POST | `/api/deployments` | Bearer JWT | Record a deployment for an owned service |
| DELETE | `/api/deployments/:id` | Bearer JWT | Delete an owned deployment |
| GET | `/api/dashboard/summary` | Bearer JWT | Read dashboard summary |

List endpoints support pagination with `page` and `limit` (default 10, maximum 50). Services additionally support `environment`, `status`, and `search`; deployments support `service` and `status`.

## Authentication and Security

- Passwords are hashed with bcrypt before storage.
- JWTs are signed with HS256, include issuer and audience claims, and expire after one day.
- The server validates required environment configuration and requires a JWT secret of at least 32 bytes.
- Joi validates request bodies, query parameters, and ObjectId route parameters.
- Controllers scope service and deployment queries to the authenticated owner.
- CORS allows the configured client origin.
- Login is rate limited to five attempts per 15 minutes and registration to 15 attempts per hour, per process.
- The browser stores JWTs in `localStorage` where available, with an in-memory fallback when storage is blocked. This is not equivalent to an HTTP-only cookie and remains more exposed to token theft if a cross-site scripting flaw is introduced.

## Tests and Build

Run the backend API tests:

```powershell
Set-Location server
npm test
```

Run frontend tests, lint, and production build:

```powershell
Set-Location client
npm test
npm run lint
npm run build
```

The backend tests use mocked Mongoose models with Jest and Supertest; they do not verify behavior against a live MongoDB instance. The frontend tests use Vitest and Testing Library.

### Verification during final review

- Backend: 63 tests passed.
- Frontend: 19 tests passed across four test files.
- ESLint: passed.
- Frontend production build: passed.
- Dependency audit: client reported no advisories; server reported 19 moderate advisories in development dependencies and none in production dependencies. Review/upgrade the affected development tooling before treating the dependency audit as clean.

## Screenshots

| Login | Register |
|---|---|
| ![DeployTrack login](docs/screenshots/login.png) | ![DeployTrack registration](docs/screenshots/register.png) |

| Dashboard | Services |
|---|---|
| ![DeployTrack dashboard](docs/screenshots/dashboard.png) | ![DeployTrack services](docs/screenshots/services.png) |

| Deployments |
|---|
| ![DeployTrack deployments](docs/screenshots/deployments.png) |

See [docs/screenshots/README.md](docs/screenshots/README.md) for the screenshot checklist. Do not include real credentials, personal information, or production data.

Demo Video : https://youtu.be/08qlBLmwt68

## Code0 Development Record

Code0 was used as an AI development assistant across these project activities:

1. Architecture understanding and backend security assessment.
2. Authentication hardening for registration, login, JWT configuration, and rate limiting.
3. Ownership enforcement and validation for services, deployments, IDs, and pagination.
4. Centralized error handling, CORS configuration, and environment startup validation.
5. Frontend session handling, API configuration, accessibility, loading/error states, and responsive UI.

The project-owner record is in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md). Before submission, verify that each activity reflects genuine Code0 use and that the independent verification statements describe checks you personally performed.

## Known Limitations

- Rate-limit counters are process-local and are not shared across multiple server instances.
- No password reset, email verification, team workspaces, or roles.
- No real-time updates, historical dashboard charts, or CI/CD integration.
- JWT storage is not HTTP-only-cookie based.
- Backend tests use model mocks; live MongoDB integration testing remains to be done.
- No backend lint script is currently configured.
