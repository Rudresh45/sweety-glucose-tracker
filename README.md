# Sweety — Blood Glucose Tracker

Sweety is a personal blood glucose log built for the Kenpath Junior Full Stack Developer JavaScript & AI assignment. Users can sign in, record up to four readings per day, manage their history, and generate reports for three calendar periods.

![Sweety dashboard with fictional data](docs/screenshots/03-dashboard.png)

## Features

- Account registration, login, session restoration, and logout
- Date-based dashboard with a four-slot completion indicator and reading statistics
- Add, edit, and delete readings, with date and time-slot filters in the history
- Daily, month-to-date and previous-calendar-month reports
- Responsive navigation, keyboard-accessible dialogs, and form feedback
- Fictional seed data and PostgreSQL integration tests

## Stack and architecture

The client uses React, Vite, React Router, Tailwind CSS, Axios, Lucide and React Context. The API uses Node.js, Express, Zod, bcrypt, JWT, Helmet, CORS and node-postgres. The project uses npm workspaces, ESLint and Prettier. Supertest drives the Express API with the Node.js test runner.

React Router guards the workspace while the authentication context restores the session through `GET /api/auth/me`. Components call Axios services and display the API results. Express middleware checks request origin and session, handlers validate input, services apply business rules, and repositories run parameterized SQL against a connection pool. The API returns JSON for React to render. The dashboard calls the daily report endpoint again after every reading mutation.

<details>
<summary>Project structure</summary>

```text
client/
  src/
    components/   Reusable controls, reading views, dialogs, and feedback
    constants/    Reading slot labels and icons
    context/      Session and notification providers
    hooks/        Request lifecycle and application-local date
    layouts/      Navigation, app shell, and route guards
    pages/        Authentication, dashboard, history, and reports
    services/     Axios configuration and endpoint functions
    utils/        Date formatting
server/
  src/
    config/       Environment validation and PostgreSQL pooling
    controllers/  Request parsing and HTTP responses
    database/     SQL schema, initializer, and fictional seed
    middleware/   Session, CSRF, and error handling
    repositories/ Parameterized queries and report aggregation
    routes/       Endpoint and middleware registration
    services/     Password verification and reading business rules
    utils/        Date and reading helpers
    validators/   Zod schemas
    app.js        Express application factory
    server.js     Server entry point
  tests/          Supertest integration tests
docs/             Implementation notes and submission screenshots
```

</details>

## Run locally

Install Node.js 22.12 or later, npm, Git and PostgreSQL. The application was verified on PostgreSQL 18. Start PostgreSQL before proceeding.

### 1. Create the database and role

Open `psql` as a PostgreSQL administrator and run the following. The password prompt sets a password for the local Sweety database role.

```sql
CREATE ROLE sweety LOGIN;
\password sweety
CREATE DATABASE sweety OWNER sweety;
CREATE DATABASE sweety_test OWNER sweety;
```

### 2. Install dependencies and configure the application

Run from the repository root. On PowerShell use `Copy-Item server/.env.example server/.env` in place of `cp`.

```sh
npm ci
cp server/.env.example server/.env
```

Set `DATABASE_URL` and `TEST_DATABASE_URL` in `server/.env` with the role and password you created. Percent-encode URL-reserved characters in the password. Set `JWT_SECRET` to a randomly generated secret of at least 32 bytes. For example, on a system with OpenSSL, run `openssl rand -hex 32`.

| Server variable     | Purpose                                                               | Local default           |
| ------------------- | --------------------------------------------------------------------- | ----------------------- |
| `DATABASE_URL`      | PostgreSQL connection URL                                             | Required                |
| `TEST_DATABASE_URL` | Dedicated integration-test database URL                               | Required for tests      |
| `JWT_SECRET`        | JWT signing secret                                                    | Required                |
| `SESSION_HOURS`     | Cookie and JWT lifetime in hours                                      | `12`                    |
| `APP_TIMEZONE`      | IANA timezone for calendar rules                                      | `Asia/Kolkata`          |
| `APP_ORIGIN`        | Exact allowed browser origin                                          | `http://127.0.0.1:5173` |
| `HOST`              | API listening address                                                 | `127.0.0.1`             |
| `PORT`              | API port                                                              | `4000`                  |
| `NODE_ENV`          | Development, test, or production mode                                 | `development`           |
| `TRUST_PROXY`       | `loopback` when a trusted local reverse proxy sets forwarding headers | Empty                   |

Vite forwards `/api` to `http://127.0.0.1:4000` during development. For a changed backend address, copy `client/.env.example` to `client/.env` and set `API_PROXY_TARGET`. Keep `VITE_API_URL` empty for the same-origin setup. A separately hosted same-site frontend may set it to the API base URL including `/api`. Set `APP_ORIGIN` to that frontend’s exact origin.

### 3. Initialize, seed and start

```sh
npm run db:init
npm run db:seed
npm run dev
```

Open the browser at [http://127.0.0.1:5173](http://127.0.0.1:5173). The health endpoint is available at [http://127.0.0.1:4000/api/health](http://127.0.0.1:4000/api/health). You can also start the two workspaces in separate terminals with `npm run dev -w server` and `npm run dev -w client`.

Use the local demo account **demo@example.test** with password **SweetyDemo2026!**. The seed includes fictional readings for today and earlier dates across several months. Running it again preserves existing readings and resets the demo account password.

### Serve a production build

Run `npm run build` and then `npm start` with `NODE_ENV=production`. Express serves the compiled client and the API from the same origin. Use an HTTPS reverse proxy and set `APP_ORIGIN` to the public HTTPS origin. For a trusted proxy on the same host, set `TRUST_PROXY=loopback` and configure the proxy to overwrite incoming forwarding headers. Use a production database and a separate randomly generated signing secret. The seed command is disabled in production mode.

## Business rules and security

- Slots are `1` Morning (fasting), `2` After breakfast, `3` After lunch and `4` After dinner.
- A glucose value must be a whole number from 40 to 600 mg/dL. This range is an application input constraint.
- Dates use real calendar dates in `YYYY-MM-DD` format, through the current day in `APP_TIMEZONE`. PostgreSQL stores reading dates as `DATE`.
- Each account can save one reading per slot per day. Writes for an account take a PostgreSQL row lock so an availability check and write run together. The slot check and composite unique key enforce the four-reading limit in the database. With all slots filled, the daily-limit error takes precedence over the duplicate-slot error. An edit excludes the reading being edited from the occupancy check.
- Daily reports use the selected date. Month-to-date includes the first day of that month through the selected date. Previous-month reports use the entire preceding calendar month. PostgreSQL calculates highest, lowest, average rounded to one decimal place, and total count. Empty reports use null statistics and a count of zero.
- Passwords are hashed with bcrypt. A signed, expiring JWT is stored in an HttpOnly, SameSite=Strict cookie and the production cookie is Secure and host-bound. The API verifies that every reading query is scoped to the user ID from the session. The browser sends a custom request header for writes, and Express checks any supplied Origin against the configured origin. Restricted CORS prevents an untrusted browser origin from sending a credentialed custom-header request.
- API responses use `Cache-Control: no-store`. Helmet sets browser security headers, authentication routes are rate-limited, and the JSON request body limit is 16 KB. Authentication and error logs omit user records, credentials and session values.

## API

The base path is `/api`. Success responses with a body use `{ "data": ... }`. Errors use `{ "error": { "code": "...", "message": "...", "fields": {} } }` with optional `fields`. Use `Content-Type: application/json` for JSON bodies and `X-Sweety-Request: 1` on every write. Send the cookie received from login on protected requests. The server clears it on logout.

| Method and path                        | Request                                                  | Success                                                  |
| -------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| `GET /health`                          | None                                                     | `200` ready, or `503` if PostgreSQL is unavailable       |
| `POST /auth/register`                  | `name`, `email`, `password`, `confirmPassword`           | `201` public user                                        |
| `POST /auth/login`                     | `email`, `password`                                      | `200` public user and timezone, with session cookie      |
| `POST /auth/logout`                    | None                                                     | `204` clears session cookie                              |
| `GET /auth/me`                         | Session                                                  | `200` public user and timezone                           |
| `POST /readings`                       | `date`, numeric `slot`, numeric `glucose`                | `201` reading                                            |
| `GET /readings`                        | Optional `date` and `slot` query filters                 | `200` readings ordered by newest date and ascending slot |
| `GET /readings/:id`                    | Reading ID                                               | `200` reading                                            |
| `PATCH /readings/:id`                  | Reading ID and at least one of `date`, `slot`, `glucose` | `200` updated reading                                    |
| `DELETE /readings/:id`                 | Reading ID                                               | `204`                                                    |
| `GET /reports/daily?date=YYYY-MM-DD`   | Selected date                                            | `200` period, statistics and reading details             |
| `GET /reports/mtd?date=YYYY-MM-DD`     | Selected date                                            | `200` period and statistics                              |
| `GET /reports/monthly?date=YYYY-MM-DD` | Selected date                                            | `200` preceding calendar month and statistics            |

A reading has `id`, `date`, `slot` and `glucose`. A report has `type`, `selectedDate`, `period: { from, to }` and `statistics: { highest, lowest, average, count }`. Daily reports also include the ordered `readings` array. Other response statuses include `400` invalid input, `401` authentication required or invalid credentials, `403` unverified request, `404` resource unavailable to the caller, `409` conflict, `413` request too large, `429` too many authentication attempts and `500` internal error.

## Verify the project

```sh
npm test
npm run lint
npm run format:check
npm run build
```

The tests create and remove their own randomized schema inside the database specified by `TEST_DATABASE_URL`. The runner requires an explicit test database name ending in `_test`, checks that it differs from the application database, and verifies the connected database name before writing. The database role needs permission to create schemas there.

Tests cover session and CSRF behavior, validation, concurrent reading writes, ownership, CRUD, report statistics, empty reports, leap years, and the January boundary. See the [implementation stages and verification notes](docs/implementation.md) for the test run and browser checks.

## Screenshots

The walkthrough uses fictional accounts and readings.

| Step            | Screenshot                                                                                                                                                                                                        |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account access  | [Login](docs/screenshots/01-login.png) · [Registration](docs/screenshots/02-registration.png)                                                                                                                     |
| Dashboard       | [Desktop dashboard](docs/screenshots/03-dashboard.png) · [Mobile dashboard](docs/screenshots/12-mobile-dashboard.png)                                                                                             |
| Reading changes | [Add](docs/screenshots/04-add-reading.png) · [Validation](docs/screenshots/05-validation.png) · [Edit](docs/screenshots/06-edit-reading.png) · [Delete confirmation](docs/screenshots/07-delete-confirmation.png) |
| History         | [My Readings](docs/screenshots/08-reading-history.png)                                                                                                                                                            |
| Reports         | [Daily](docs/screenshots/09-daily-report.png) · [Month-to-date](docs/screenshots/10-month-to-date-report.png) · [Previous month](docs/screenshots/11-previous-month-report.png)                                   |
| End session     | [Logout](docs/screenshots/13-logout.png)                                                                                                                                                                          |

## Assumptions and future improvements

- The app defaults to Asia/Kolkata. The dashboard uses its selected date when opening the reading form. In history, the form opens on the current application-local date.
- The MVP serves individual accounts. Login throttling uses Express process memory. Session expiration applies after 12 hours by default.
- Future work includes paginated history, interactive trends, frontend component tests, and report export.
