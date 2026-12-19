# Development log

## 2026-12-18 — Frontend preview

- Replaced the Vite starter screen with a responsive Split-Room experience.
- Added public login and registration forms, a mock auth context, and
  protected room routes. The browser stores only a demo user session.
- Added a rooms dashboard with mock create-room and join-by-code flows.
- Added a room workspace with expense add/edit/delete, equal splits, and
  validated custom shares.
- Added net balance calculations, simplified who-owes-whom suggestions, and
  local full or partial settlement records.
- Kept mock data operations behind service modules so they can later be
  replaced with calls to the server API.
- Verified the client with `npm run lint` and `npm run build`.

## 2026-12-19 — Backend APIs

- Added JWT register, login, and current-user endpoints with password hashing
  and request validation.
- Added authenticated group creation, listing, member details, email-based
  member addition, generated invite codes, and invite-code joining.
- Added group-scoped expense list/create/edit/delete routes. Amounts and splits
  remain integer paise; equal splits distribute remainder paise and exact
  splits must total the expense amount.
- Added member balance and minimized transfer calculations, settlement history,
  and recording of payments against the current outstanding debt.
- Added Supertest coverage for group joining, expense operations, and
  settlements.
- Fixed the Jest/MongoDB driver handshake by passing Node's OS runtime adapter
  into the Mongoose test connection.

## 2026-12-19 — Frontend API integration

- Connected login, registration, and session restoration to JWT backend routes.
- Connected group listing, creation, joining, member management, expense CRUD,
  balances, and settlement history/payment recording to backend APIs.
- Kept amount forms in decimal currency units while converting requests and
  responses to/from integer paise; currency displays use INR formatting.
- Removed browser mock data modules and clear legacy demo storage keys. The
  client retains only the JWT token in localStorage.
- The client and server still need a configured running MongoDB instance for
  manual end-to-end use.