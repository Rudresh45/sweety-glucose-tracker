# Sweety — Blood Glucose Tracker

Sweety is a personal blood glucose log built for the Kenpath Junior Full Stack Developer JavaScript & AI assignment. Users can sign in, record up to four readings per day, manage their history, and generate reports for three calendar periods.

[Public GitHub repository](https://github.com/Rudresh45/sweety-glucose-tracker) · [Commit history](https://github.com/Rudresh45/sweety-glucose-tracker/commits/main/)

[Run locally](#run-locally) · [Run with Docker Compose](docs/containers.md) · [Demo accounts](#demo-accounts-and-sample-data) · [Run tests](#run-tests) · [Screenshots](#screenshots) · [Notes](#notes)

![Sweety dashboard with fictional data](docs/screenshots/03-dashboard.png)

## Features

- Account registration, login, session restoration, and logout
- Date-based dashboard with a four-slot completion indicator and reading statistics
- Add, edit, and delete readings, with date and time-slot filters in the history
- Daily, month-to-date and previous-calendar-month reports
- Interactive monthly trends with time-slot filters and daily averages
- Read-only doctor workspaces with patient-managed report access
- Optional Redis report caching and a separate BullMQ reminder worker
- Docker Compose for the frontend, API, PostgreSQL, Redis, and worker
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

You’ll need Node.js 22.12 or later with npm, Git, and a running PostgreSQL server. The commands below use Windows PowerShell. On macOS or Linux, use `npm` in place of `npm.cmd` and `cp server/.env.example server/.env` to copy the environment template.

If you’re starting from a fresh copy, clone the repository and open its folder.

```powershell
git clone https://github.com/Rudresh45/sweety-glucose-tracker.git
cd sweety-glucose-tracker
```

### 1. Set up PostgreSQL

Open **SQL Shell (psql)** from the Windows Start menu and connect to your local PostgreSQL server. For a default install, use host `localhost`, database `postgres`, port `5432`, and username `postgres`. Enter the PostgreSQL administrator password you chose during installation.

Run these commands once in SQL Shell. When `\password sweety` prompts you, choose a password for Sweety’s database role. Create `sweety_test` if you plan to run the automated tests.

```sql
CREATE ROLE sweety LOGIN;
\password sweety
CREATE DATABASE sweety OWNER sweety;
CREATE DATABASE sweety_test OWNER sweety;
```

### 2. Install dependencies and configure Sweety

Open a PowerShell terminal in the project folder, where this README and the root `package.json` are located.

```powershell
npm.cmd ci
if (-not (Test-Path server/.env)) {
    Copy-Item server/.env.example server/.env
}
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Open `server/.env`. Set `JWT_SECRET` to the random value printed by the last command. Edit `DATABASE_URL` to use the password you chose for the `sweety` database role. Set `TEST_DATABASE_URL` the same way if you created `sweety_test`.

```dotenv
DATABASE_URL=postgresql://sweety:YOUR_DB_PASSWORD@127.0.0.1:5432/sweety
TEST_DATABASE_URL=postgresql://sweety:YOUR_DB_PASSWORD@127.0.0.1:5432/sweety_test
JWT_SECRET=PASTE_YOUR_GENERATED_VALUE_HERE
```

Use your actual PostgreSQL host and port if they differ. Percent-encode reserved characters in the password, such as `@` as `%40`.

### 3. Initialize the database

```powershell
npm.cmd run db:init
```

### 4. Start the server and client

Run both workspaces in one terminal.

```powershell
npm.cmd run dev
```

To run them separately, open two terminals in the project folder.

```powershell
# Terminal 1 — Express server
npm.cmd run dev -w server

# Terminal 2 — React client
npm.cmd run dev -w client
```

Keep the terminal open and visit [http://127.0.0.1:5173](http://127.0.0.1:5173). Check the API at [http://127.0.0.1:4000/api/health](http://127.0.0.1:4000/api/health). Press **Ctrl+C** to stop the app.

## Environment files

Use the template for the way you’re running the project. Keep generated values and database passwords in your local environment files.

| Template                                     | Local file                 | Used for                                                  |
| -------------------------------------------- | -------------------------- | --------------------------------------------------------- |
| [`.env.example`](.env.example)               | `.env` at the project root | Docker Compose settings and secrets                       |
| [`server/.env.example`](server/.env.example) | `server/.env`              | Express, PostgreSQL, tests, and the optional Redis worker |
| [`client/.env.example`](client/.env.example) | `client/.env`              | Optional Vite proxy or API URL overrides                  |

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

## Demo accounts and sample data

After initializing the database, run the seed command from the project folder.

```powershell
npm.cmd run db:seed
```

The [seed script](server/src/database/seed.js) creates these fictional accounts and adds sample readings across several dates for the patient.

| Account | Email                 | Local demo password |
| ------- | --------------------- | ------------------- |
| Patient | `demo@example.test`   | `SweetyDemo2026!`   |
| Doctor  | `doctor@example.test` | `SweetyDemo2026!`   |

Sign in as the patient to explore the dashboard, reading history, and reports. Re-running the seed preserves existing readings and resets the demo account passwords.

## Optional features

### Enable Redis report caching

For an existing database, run `npm run db:init` to install report versioning. Set `REDIS_URL` in `server/.env` to a private Redis endpoint and restart the API. A blank URL leaves caching disabled. `REPORT_CACHE_TTL` defaults to 300 seconds, and `REDIS_TIMEOUT_MS` defaults to 500 milliseconds. The API continues to serve reports from PostgreSQL during a Redis outage.

The API authorizes the request before reading Redis. Each reading write changes its owner's report version in the same PostgreSQL transaction. That invalidates daily, month-to-date, previous-month and trend results together, including both dates when a reading moves. Older cache entries expire on their existing TTL.

To exercise the Redis integration tests, set `TEST_REDIS_URL` to an isolated Redis instance and run `npm run test:backend`.

### Run the daily reminder worker

Run `npm run db:init` after upgrading an existing database and configure `REDIS_URL`. Start `npm run worker` in its own terminal. The scheduled job runs at 9:00 PM in `APP_TIMEZONE` by default. Configure `REMINDER_CRON`, `REMINDER_ATTEMPTS`, and `REMINDER_CONCURRENCY` in `server/.env`. Set `REMINDER_ENABLED=false` to disable automatic scheduling while keeping manual jobs available.

Run `npm run reminder:enqueue` to queue a manual job for today, or `npm run reminder:enqueue -- 2026-10-15` to use a past date. The worker logs aggregate counts for patients with fewer than four readings. It keeps one PostgreSQL outcome per date and records duplicate attempts without generating additional reminders. The log contains no names, emails, or glucose values. The worker sends no messages.

The worker and cache can share a private Redis instance with persistent storage and the `noeviction` policy so queued jobs stay available. Stop the standalone worker with **Ctrl+C**.

### Try doctor access

Run `npm run db:init` after updating an existing database. The migration keeps existing accounts and readings and gives existing accounts the patient role.

1. Run the demo seed to create both fictional accounts.
2. Sign in as `demo@example.test` and open **Care access**. Enter `doctor@example.test` and choose **Grant report access**.
3. Sign in as `doctor@example.test` with the same demo password. Open the patient’s reports from **Assigned patients**.
4. Return to the patient account and choose **Revoke access**. The API denies future requests from that doctor immediately.

New registrations create patient accounts. A database administrator can provision a doctor by setting the verified account’s `users.role` to `doctor`. Doctors can read reports and trends for consenting patients. The reading management endpoints are restricted to patients.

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

| Method and path                        | Request                                                  | Success                                                      |
| -------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------ |
| `GET /health`                          | None                                                     | `200` ready, or `503` if PostgreSQL is unavailable           |
| `POST /auth/register`                  | `name`, `email`, `password`, `confirmPassword`           | `201` public user                                            |
| `POST /auth/login`                     | `email`, `password`                                      | `200` public user and timezone, with session cookie          |
| `POST /auth/logout`                    | None                                                     | `204` clears session cookie                                  |
| `GET /auth/me`                         | Session                                                  | `200` public user and timezone                               |
| `POST /readings`                       | `date`, numeric `slot`, numeric `glucose`                | `201` reading                                                |
| `GET /readings`                        | Optional `date` and `slot` query filters                 | `200` readings ordered by newest date and ascending slot     |
| `GET /readings/:id`                    | Reading ID                                               | `200` reading                                                |
| `PATCH /readings/:id`                  | Reading ID and at least one of `date`, `slot`, `glucose` | `200` updated reading                                        |
| `DELETE /readings/:id`                 | Reading ID                                               | `204`                                                        |
| `GET /reports/daily?date=YYYY-MM-DD`   | Selected date                                            | `200` period, statistics and reading details                 |
| `GET /reports/mtd?date=YYYY-MM-DD`     | Selected date                                            | `200` period and statistics                                  |
| `GET /reports/monthly?date=YYYY-MM-DD` | Selected date                                            | `200` preceding calendar month and statistics                |
| `GET /reports/trends?month=YYYY-MM`    | Selected month                                           | `200` chronological daily aggregates and individual readings |

A reading has `id`, `date`, `slot` and `glucose`. A report has `type`, `selectedDate`, `period: { from, to }` and `statistics: { highest, lowest, average, count }`. Daily reports also include the ordered `readings` array. Other response statuses include `400` invalid input, `401` authentication required or invalid credentials, `403` unverified request, `404` resource unavailable to the caller, `409` conflict, `413` request too large, `429` too many authentication attempts and `500` internal error.

Doctors pass `patientId` on report and trend requests. The API checks the current assignment on every request. The care endpoints are `GET /api/care/assignments` (list), `POST /api/care/assignments` with `doctorEmail` (grant), and `DELETE /api/care/assignments/:doctorId` (revoke).

## Run tests

```powershell
npm.cmd test
```

`npm.cmd test` runs both suites. Set `TEST_DATABASE_URL` to the separate PostgreSQL test database first. The runner creates and removes a temporary schema there. The database role needs permission to create schemas.

| Command                     | Purpose                                        |
| --------------------------- | ---------------------------------------------- |
| `npm.cmd run test:backend`  | PostgreSQL and API tests                       |
| `npm.cmd run test:frontend` | Reading-form tests with mocked API responses   |
| `npm.cmd run test:watch`    | Watch mode for frontend tests                  |
| `npm.cmd run test:coverage` | Frontend coverage report in `client/coverage/` |
| `npm.cmd run lint`          | ESLint checks                                  |
| `npm.cmd run format:check`  | Prettier checks                                |
| `npm.cmd run build`         | Production frontend build                      |

Set `TEST_REDIS_URL` to an isolated Redis instance to include the Redis and BullMQ integration tests. The frontend suite runs without a database. See the [verification notes](docs/implementation.md) for the test results and browser checks.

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

## Notes

### Assumptions

- The app defaults to Asia/Kolkata. The dashboard uses its selected date when opening the reading form. In history, the form opens on the current application-local date.
- Patients choose which doctors can view their reports. Demo accounts and screenshot data are fictional.
- Sessions expire after 12 hours by default. The API stores login rate limits in process memory.

### What I’d improve with more time

- Add server-side pagination for long reading histories.
- Add CSV export for selected reports.
- Run browser smoke tests automatically in GitHub Actions.
