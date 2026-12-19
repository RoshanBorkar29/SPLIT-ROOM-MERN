# Split-Room

Split-Room is a shared-expense app organized around rooms for homes, trips, and
events. Members can track what was paid, split costs, see simplified balances,
and record payments between one another.

## Project status

The Express backend now provides JWT authentication, groups and invite-code
joining, member management, integer-paise expense CRUD, group balances, and
settlement history and recording. The React frontend uses these APIs for
authentication, rooms, expenses, balances, and settlements. The JWT is kept
in browser storage; app records are stored in MongoDB rather than browser mock
stores.

## Technology

- **Client:** React 19, Vite, React Router, Axios, and Oxlint
- **Server:** Node.js, Express 5, Mongoose, and MongoDB
- **Server auth and validation:** bcryptjs, jsonwebtoken, and Zod
- **Server test tools:** Jest, Supertest, and mongodb-memory-server

## Run locally

Install dependencies in each app directory:

```powershell
cd server
npm install
```

Copy `server/.env.example` to `server/.env`, make sure MongoDB is running, and
then start the server:

```powershell
npm run dev
```

In a second terminal, install and start the frontend:

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

The client uses `VITE_API_BASE_URL` from `client/.env`, defaulting to
`http://localhost:5000/api`. The server's `CLIENT_URL` must match the Vite
origin when it differs from `http://localhost:5173`.

Open the Vite URL printed in the terminal (normally `http://localhost:5173`).
The frontend can also be linted and built with:

```powershell
npm run lint
npm run build
```

The server reads `PORT`, `MONGO_URI`, `CLIENT_URL`, `JWT_SECRET`, and
`JWT_EXPIRES_IN` from `server/.env`. Use a long, unique secret for
`JWT_SECRET`; never commit real environment files or credentials.

## Backend API

All API routes return JSON. Protected routes require
`Authorization: Bearer <token>`. Request validation errors return HTTP 400
with a `message` and an `errors` array. API errors use a JSON `message`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Server and MongoDB connection status |
| `POST` | `/api/auth/register` | Register with `{ name, email, password }`; returns `{ token, user }` |
| `POST` | `/api/auth/login` | Sign in with `{ email, password }`; returns `{ token, user }` |
| `GET` | `/api/auth/me` | Return the authenticated user |
| `GET` | `/api/groups` | List groups the user belongs to |
| `POST` | `/api/groups` | Create a group with `{ name, category? }`; response includes its invite code |
| `GET` | `/api/groups/:groupId` | Get a group and its members |
| `POST` | `/api/groups/join` | Join with `{ inviteCode }` |
| `POST` | `/api/groups/:groupId/members` | Add a registered user with `{ email }` |
| `GET` | `/api/groups/:groupId/expenses` | List expenses, newest first |
| `POST` | `/api/groups/:groupId/expenses` | Create an equal or exact split expense |
| `PATCH` | `/api/groups/:groupId/expenses/:expenseId` | Replace expense details and splits |
| `DELETE` | `/api/groups/:groupId/expenses/:expenseId` | Delete an expense |
| `GET` | `/api/groups/:groupId/balances` | Return member net balances and simplified transfers |
| `GET` | `/api/groups/:groupId/settlements` | List settlement history |
| `POST` | `/api/groups/:groupId/settlements` | Record a payment against an outstanding transfer |

Expense amounts and splits use integer paise. Equal-split requests provide
`description`, `amountPaise`, `paidBy`, and `splitType: "equal"`; the backend
distributes any remainder paise deterministically. Exact-split requests use
`splitType: "exact"` and add a `splits` array of
`{ memberId, amountPaise }` entries whose amounts must sum to the total.

Settlement requests use
`{ fromMemberId, toMemberId, amountPaise }`. The authenticated user must be
the payer, both people must belong to the group, and the payment cannot exceed
their current simplified debt.

## Use the application

1. Register an account or log in from `/login` and `/register`.
2. Create a room or join a group with the invite code shared by a member.
3. Add registered members by email from the room workspace.
4. Create, edit, and delete expenses with equal or exact splits. Amounts are
   sent to the server as integer paise.
5. Review server-calculated balances and record a payment when you are the
   member who owes it.

The client clears old demo-only localStorage entries when it starts. Only the
JWT token is retained by the frontend; groups and ledger records are fetched
from the backend.

## Useful checks

```powershell
cd client
npm run lint
npm run build
```

The server package defines `npm test` for model and API coverage. The API tests
use mongodb-memory-server and do not use the configured application database.