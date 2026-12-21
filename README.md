# SplitRoom

SplitRoom is a shared-expense application for friends, roommates, and travel
groups. Create a room, record shared expenses, see who owes whom, and track
settlements in one place.

**Public repository:** [RoshanBorkar29/SPLIT-ROOM-MERN](https://github.com/RoshanBorkar29/SPLIT-ROOM-MERN)

##DEMO VIDE-->https://drive.google.com/file/d/1iEVcLtt7dwIpJE8c4uLnMb_4OWBBILgL/view?usp=drive_link

## Features

- Register and log in with JWT-based authentication.
- Create rooms, invite people with a join code, or add registered members by
  email.
- Record, edit, and delete expenses in a room.
- Split expenses equally or enter exact member shares.
- Calculate member balances and simplify transfers into a minimal settle-up
  list.
- Record partial or full payments and review settlement history.
- Store monetary values as integer paise in the API and database to avoid
  floating-point rounding errors.
- Use a responsive dark interface with category avatars for Trip, Dinner,
  Home, and Event.

## Technologies

- **Frontend:** React 19, Vite, React Router, Axios, and Oxlint
- **Backend:** Node.js, Express 5, Mongoose, and MongoDB
- **Authentication and validation:** bcryptjs, jsonwebtoken, and Zod
- **Backend tests:** Jest, Supertest, and mongodb-memory-server

## Application architecture

```text
Browser
  React pages and auth context
        │ Axios requests with JWT
        ▼
  Express REST API
    ├── Auth routes and JWT middleware
    ├── Group, expense, balance, and settlement routes
    ├── Zod request validation
    └── Mongoose models and balance service
        │
        ▼
      MongoDB
```

The frontend separates API calls into `client/src/api/`. Express routes are
under `server/src/routes/`; authentication and request validation middleware
are in `server/src/middleware/`. The backend stores expense and settlement
amounts as integer paise. The browser converts between paise and formatted
rupee amounts at the API/rendering boundary.

## Prerequisites

- Node.js and npm
- A MongoDB instance, either local or hosted

## Setup and installation

### 1. Configure and start the backend

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Edit `server/.env` and set `MONGO_URI` to your MongoDB connection string.
Replace the example `JWT_SECRET` with a long, unique secret. Keep `.env`
private and never commit real credentials.

Start the API:

```powershell
npm run dev
```

The backend runs on port `5000` by default. Its CORS origin defaults to
`http://localhost:5173`.

### 2. Configure and start the frontend

In another terminal:

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

The client uses `VITE_API_BASE_URL` from `client/.env`, defaulting to
`http://localhost:5000/api`. If you run the API or Vite on a different origin,
update `VITE_API_BASE_URL` and the backend's `CLIENT_URL` to match.

Open the Vite URL printed in the terminal, normally
`http://localhost:5173`. Register an account to begin creating or joining
rooms.

## Running checks

Run backend tests, which use an isolated in-memory MongoDB instance:

```powershell
cd server
npm test
```

Lint and build the frontend:

```powershell
cd client
npm run lint
npm run build
```

## Screenshots and Demo
Login page--><img width="1913" height="922" alt="Screenshot 2026-12-20 120939" src="https://github.com/user-attachments/assets/e9fa15f4-c287-41d4-9d31-6ff13da62a78" />
Home page--><img width="1917" height="921" alt="Screenshot 2026-12-20 121005" src="https://github.com/user-attachments/assets/bebc56fc-993e-48e0-b66d-29f699e78e8c" />
Expense Group--><img width="1833" height="892" alt="Screenshot 2026-12-20 121122" src="https://github.com/user-attachments/assets/50e4822b-2393-45ba-a7e5-22209195de86" />
Expense Group--><img width="1261" height="858" alt="Screenshot 2026-12-20 121138" src="https://github.com/user-attachments/assets/20ebcb56-2cfa-4915-912f-20a5c6b55ff9" />



## AI Development Experience — Code0

Code0 was used as an AI development assistant to explore the project, plan
features, implement code in small steps, explain implementation choices, and
help diagnose issues. Changes were guided and reviewed during development;
the application and its tests were run to check the resulting work.

Examples of development tasks completed with Code0:

1. Built and refined the React login, room dashboard, and room expense
   workspace.
2. Created the dark visual theme and category avatar icons.
3. Implemented the Express authentication, room, expense, balance, and
   settlement APIs with integer-paise handling.
4. Diagnosed and fixed the Jest/MongoDB driver handshake issue so the backend
   API tests could connect to mongodb-memory-server.
5. Connected the frontend screens to the backend APIs and removed the browser
   mock-data services.

## Backend API overview

Protected endpoints require an
`Authorization: Bearer <token>` header.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Check server and MongoDB connection status |
| `POST` | `/api/auth/register` | Register and receive a JWT |
| `POST` | `/api/auth/login` | Sign in and receive a JWT |
| `GET` | `/api/auth/me` | Get the authenticated user |
| `GET` | `/api/groups` | List the user's groups |
| `POST` | `/api/groups` | Create a group and invite code |
| `POST` | `/api/groups/join` | Join a group with an invite code |
| `GET` | `/api/groups/:groupId` | Get group details and members |
| `POST` | `/api/groups/:groupId/members` | Add a registered member by email |
| `GET` | `/api/groups/:groupId/expenses` | List group expenses |
| `POST` | `/api/groups/:groupId/expenses` | Add an expense |
| `PATCH` | `/api/groups/:groupId/expenses/:expenseId` | Edit an expense |
| `DELETE` | `/api/groups/:groupId/expenses/:expenseId` | Delete an expense |
| `GET` | `/api/groups/:groupId/balances` | Get balances and simplified transfers |
| `GET` | `/api/groups/:groupId/settlements` | List settlement history |
| `POST` | `/api/groups/:groupId/settlements` | Record a settle-up payment |
