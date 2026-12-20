# DeployTrack

DeployTrack is a MERN-stack deployment tracking application for small development teams. It provides a user-specific place to register services, record deployments, monitor service health, and view deployment performance.

## Problem

Small teams often track releases in spreadsheets or chat messages. That makes it difficult to answer basic questions such as which version is deployed, whether the latest release failed, or whether a service is healthy.

DeployTrack keeps that information in a structured MongoDB database and presents it through a React dashboard.

## Features

- User registration and login
- Password hashing with bcrypt
- JWT authentication and protected routes
- Service creation, editing, deletion, search, filtering, and pagination
- Deployment logging and filtering
- User-specific service and deployment ownership
- Dashboard totals, status counts, success rate, and recent deployments
- Joi input validation and centralized backend error handling
- Responsive navigation and data tables

## Technology Stack

### Frontend
- React 19
- Vite
- React Router
- Axios
- Plain CSS

### Backend
- Node.js
- Express 5
- Mongoose
- MongoDB
- JSON Web Tokens
- bcryptjs
- Joi
- Jest
- Supertest

## Architecture

```text
React Pages
  |
  | Axios + Authorization: Bearer JWT
  v
Express Routes
  |
  | Authentication + Joi validation
  v
Controllers
  |
  | Mongoose queries
  v
MongoDB
```

The frontend is responsible for presentation and navigation. The backend owns authentication, validation, database operations, and security checks. MongoDB stores users, services, and deployments as separate documents.

## Project Structure

```text
deploytrack/
  client/
    src/
      components/
      context/
      pages/
      api.js
      App.jsx
      main.jsx
      index.css
  server/
    controllers/
    middleware/
    models/
    routes/
    validators/
    tests/
    app.js
    server.js
```

## Database Models

### User
- `name`
- unique, normalized `email`
- hashed `password`
- created and updated timestamps

### Service
- `name`
- `environment`: `dev`, `staging`, or `prod`
- optional `repoUrl`
- `status`: `healthy`, `degraded`, or `down`
- `createdBy`: reference to the owning user

### Deployment
- `service`: reference to a service
- `version`
- `status`: `success`, `failed`, or `rolled-back`
- optional `notes`
- `deployedBy`: reference to the owning user

## API Summary

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Log in and receive a JWT |
| GET | `/api/auth/me` | Get the authenticated user |
| GET | `/api/health` | Check that the API is running |
| GET, POST | `/api/services` | List or create services |
| GET, PUT, DELETE | `/api/services/:id` | Read, update, or delete a service |
| GET, POST | `/api/deployments` | List or create deployments |
| DELETE | `/api/deployments/:id` | Delete a deployment |
| GET | `/api/dashboard/summary` | Read dashboard totals |

All service and deployment endpoints require `Authorization: Bearer <token>`.

## Environment Configuration

Create `server/.env`:

```text
PORT=5000
MONGO_URI=your-mongodb-connection-string
JWT_SECRET=your-long-random-secret
CLIENT_URL=http://localhost:5173
```

Create `client/.env`:

```text
VITE_API_URL=http://localhost:5000/api
```

Do not commit real credentials or `.env` files.

## Installation and Running

Server:

```powershell
cd server
npm install
npm run dev
```

Client:

```powershell
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

## Testing

The backend tests use isolated Jest model mocks. They do not connect to or modify the application’s production or development database.

```powershell
cd server
npm test
```

Current test coverage includes:
- Successful and duplicate registration
- Login success and password failure
- Missing and valid JWT behavior
- Service CRUD
- Cross-user service access prevention
- Invalid service IDs
- Deployment creation and validation
- Cross-user deployment prevention
- Dashboard calculations

## Frontend Build

```powershell
cd client
npm run build
npm run lint
```

## Screenshots

Add final screenshots before submission:
- Login or registration
- Dashboard
- Services page
- Deployments page

## Code0 AI Development Experience

Code0 must be used for genuine development activities for this assignment. Do not write an activity here unless it was actually performed with Code0.

Before submission, add 3–5 factual entries in this format:

1. **Development task:** ...
   - **How Code0 assisted:** ...
   - **What I independently verified:** ...
   - **Final outcome:** ...

This project is not claiming that Code0 was used unless the activities can be demonstrated from actual development sessions.

## Known Limitations

- Password reset and email verification are not implemented.
- The application is intentionally user-isolated and does not implement team roles or shared workspaces.
- JWTs are stored in `localStorage`; for a larger production application, consider secure HTTP-only cookies and a stronger XSS defense.
- There is no real-time update mechanism.
- The dashboard does not provide historical charts.

## Security Summary

- Passwords are hashed with bcrypt before storage.
- JWTs expire after one day.
- Protected API routes verify the token and load the current user.
- Service and deployment controllers restrict database operations by ownership.
- Joi validates request bodies.
- MongoDB credentials and JWT secrets must remain in environment variables.
