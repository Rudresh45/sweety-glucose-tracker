# Implementation and verification

Sweety began in an empty workspace. The deliverable is one npm workspace with a React client, an Express API, and a PostgreSQL database. The frontend and API share an origin during local development through Vite’s proxy. In production, Express can serve both behind HTTPS.

## Development stages

| Stage and objective                         | Delivered files and behavior                                                                                                    | How to check                                                             |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1. Initialize the project                   | Root and workspace `package.json` files, lockfile, ESLint, Prettier, and Git settings establish the JavaScript project.         | `npm ci`                                                                 |
| 2. Connect PostgreSQL and define the schema | `server/src/config/` and `server/src/database/schema.sql` define the pool, configuration, keys, constraints, and history index. | `npm run db:init`, health endpoint, and constraint tests                 |
| 3. Authenticate accounts                    | Auth controller, service, repository, and session middleware validate, hash, register, sign in, restore, and clear a session.   | Registration, login, CSRF, cookie, expiry, and rate-limit tests          |
| 4. Manage readings                          | Reading controller, validator, service, and repository implement CRUD, ownership, and serialized slot checks.                   | CRUD, validation, concurrent-write, and cross-user tests                 |
| 5. Calculate reports                        | The report controller and repository calculate all three reporting periods and PostgreSQL statistics.                           | Daily, month-to-date, previous-month, leap-year, and empty-report tests  |
| 6. Test the backend                         | `server/tests/api.test.js` uses Supertest with the Express app and a separate PostgreSQL test database.                         | `npm test`                                                               |
| 7. Build reusable UI                        | `client/src/components/` and `styles.css` define form controls, statistics cards, tables, dialogs, and feedback.                | Browser inspection and `npm run build`                                   |
| 8. Connect login and registration           | Auth pages, context, API client, and route guards handle account forms and session restoration.                                 | Create a fictional account, sign in, and reload                          |
| 9. Connect the dashboard and history        | Dashboard, history, and reading dialogs fetch live data, filter records, and refresh after mutations.                           | Add, edit, cancel deletion, confirm deletion, and filter history         |
| 10. Connect reports                         | Reports page switches calendar periods and displays daily details and empty states.                                             | Open each report type and select a date without data                     |
| 11. Verify responsive interactions          | App layout, responsive styles, cancellation, and notifications handle mobile navigation and request states.                     | Check 390 px viewport, menu focus, table scrolling, and Escape dismissal |
| 12. Document setup and provide demo data    | The environment examples, seed script, and README cover setup, API use, and the demo account.                                   | `npm run db:seed` and log in with the demo credentials                   |
| 13. Verify the MVP                          | Backend tests, lint, formatting, production build, browser workflows, and fresh-clone setup verify the core features.           | Run the verification commands in the README                              |
| 14. Implement the six bonuses               | Trends, frontend tests, doctor consent, Redis caching, a BullMQ worker, and Docker Compose extend the existing app.             | See the bonus verification record below                                  |
| 15. Prepare submission                      | `docs/screenshots/` contains the walkthrough captured from the live application with fictional data.                            | Open the screenshot index in the README                                  |

The Git history records the project scaffold, PostgreSQL setup, API, integration tests and seed, React client, and submission documentation. Use `git log --oneline` to view the commit subjects and hashes.

## How a reading reaches the dashboard

1. A React form checks the date, slot, and glucose value. Axios sends JSON and the request-verification header. The browser attaches the HttpOnly session cookie.
2. Express verifies the header and origin, then verifies the JWT signature and expiry. The controller validates the JSON and passes the authenticated account ID to the service.
3. The service opens a PostgreSQL transaction, locks that account’s row, and checks slot availability. The repository writes the record using parameterized SQL. PostgreSQL also enforces the unique slot and the glucose range.
4. Express returns the saved reading. The dashboard closes the dialog and requests the daily report again. PostgreSQL calculates the statistics from the stored data, and React renders the new count and values.

The report query calculates each period using PostgreSQL calendar arithmetic. It aggregates numeric input in the database and rounds the average to one decimal place. Daily details and statistics come from the same query.

## Verification record

- The original 28 backend tests passed on PostgreSQL 18 before the bonus changes. They cover authentication, input rules, reads and writes, ownership, and all report periods.
- A fresh local Git clone passed `npm ci`, schema initialization, seeding, startup, health and build checks. ESLint and Prettier checks also passed.
- Desktop Chrome checks covered registration, failed and successful login, reload, adding and editing readings, required and range validation, daily limit, canceling and confirming deletion, history filters, all report options, the empty report state, logout, and the 404 route.
- Mobile Chrome checks used a 390 px viewport and covered navigation, menu focus and focus restoration, table containment, and closing a dialog with Escape.
- The demo database and the integration-test database are separate. Screenshots use fictional data.

## Bonus verification

| Feature            | Verified behavior                                                                                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Monthly chart      | Chrome at 390 px exercised month navigation, time-slot filters, and chart refresh after create, edit, and delete. The API tests cover chronological dates, missing values, rounding, leap years, and account isolation.  |
| Reading form tests | All 25 React Testing Library tests passed, including field validation, API failures, duplicate submission prevention, successful refresh, and editing.                                                                   |
| Doctor access      | Chrome exercised patient grant and revocation. API tests checked read-only access to all report types and rejected access to an unassigned patient.                                                                      |
| Redis report cache | Integration tests checked expiration and per-account invalidation after moving and deleting a reading. A Compose smoke test verified that writes and reports remained current with Redis stopped and after it restarted. |
| BullMQ reminders   | Tests exercised a real Redis-backed schedule, retries, duplicate prevention, timezone calculation, and restart recovery. A restarted Compose worker processed a manual job and saved one aggregate outcome.              |
| Docker Compose     | All five services became healthy. The smoke test passed registration, login, reading CRUD, and reporting through the web proxy. Data persisted across a PostgreSQL restart.                                              |

The full verification run passed 38 backend tests with Redis enabled and 25 frontend tests on Windows and inside the Compose test container. Chrome also verified the consent workflow through the container proxy. The schema upgrade ran twice on an existing PostgreSQL database and preserved accounts and readings. [Docker setup and test commands](containers.md)
