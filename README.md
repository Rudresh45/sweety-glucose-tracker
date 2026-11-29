# Sweety — Blood Glucose Tracker

## Install

Install Node.js 22.12 or later, Git, and PostgreSQL. From PowerShell, clone the project and install its dependencies.

```powershell
git clone https://github.com/Rudresh45/sweety-glucose-tracker.git
cd sweety-glucose-tracker
npm.cmd ci
```

On macOS or Linux, use `npm` in place of `npm.cmd`.

## Set up PostgreSQL

Start PostgreSQL. Open **SQL Shell (psql)** as the PostgreSQL administrator and run these commands once. When `\password sweety` prompts you, choose a password for the app's database role.

```sql
CREATE ROLE sweety LOGIN;
\password sweety
CREATE DATABASE sweety OWNER sweety;
CREATE DATABASE sweety_test OWNER sweety;
```

From the project folder, copy the server environment template and generate a signing secret.

```powershell
if (-not (Test-Path server/.env)) {
    Copy-Item server/.env.example server/.env
}
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

On macOS or Linux, use `cp -n server/.env.example server/.env` to copy the template. In `server/.env`, update `DATABASE_URL` and `TEST_DATABASE_URL` with your PostgreSQL host, port, and the password you chose. Percent-encode reserved characters in the password, such as `@` as `%40`. Put the generated signing secret in `JWT_SECRET`.

Initialize the database from the project folder.

```powershell
npm.cmd run db:init
```

## Run the server and client

Start both with one command from the project folder.

```powershell
npm.cmd run dev
```

To start them separately, run each command in its own terminal.

```powershell
npm.cmd run dev -w server
```

```powershell
npm.cmd run dev -w client
```

Open the app at [http://127.0.0.1:5173](http://127.0.0.1:5173). The API health check is at [http://127.0.0.1:4000/api/health](http://127.0.0.1:4000/api/health).

## Run tests

Set `TEST_DATABASE_URL` to the separate PostgreSQL database ending in `_test`. Run both suites from the project folder.

```powershell
npm.cmd test
```

Use `npm.cmd run test:backend` or `npm.cmd run test:frontend` to run one suite. The frontend tests use mocked API responses. Set `TEST_REDIS_URL` to an isolated Redis instance to include Redis and BullMQ integration tests.

## Notes

### Assumptions

- Reading dates use the application timezone, which defaults to `Asia/Kolkata`.
- Each patient can log one reading per time slot, with four slots per day. Doctors can view reports after the patient grants access.

### What I’d improve with more time

- Add server-side pagination for long reading histories.
- Add CSV export for selected reports.
