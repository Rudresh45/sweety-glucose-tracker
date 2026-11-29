# Run Sweety with Docker Compose

Install Docker with Compose and BuildKit support, then open a terminal in the Sweety repository. Copy the root `.env.example` to `.env`. On PowerShell use `Copy-Item .env.example .env`. Keep this file private.

Generate three distinct values with the following command and put them in `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, and `JWT_SECRET` in the root `.env`. Use the hex values directly so the database and Redis URLs are valid.

```sh
docker run --rm node:22-bookworm-slim node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

## Start and stop

```sh
docker compose up --build
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The web server proxies `/api` to the API container. PostgreSQL and Redis communicate with the API and worker over the Compose network. The frontend port is bound to loopback. Change `WEB_PORT` and `APP_ORIGIN` together to use a different port. `API_PORT` controls the API's internal listener.

```sh
docker compose ps
docker compose logs -f
docker compose logs -f worker
docker compose restart api worker
docker compose down
```

Use `docker compose up -d --build --wait` to start in the background and wait for health checks. PostgreSQL and Redis use named volumes that persist across ordinary restarts and `docker compose down`. Keep the same PostgreSQL password when reusing an initialized volume. For deployment behind an HTTPS reverse proxy, set `APP_ENV=production` and set `APP_ORIGIN` to the public HTTPS origin.

## Build the client and server

You can also build each workspace from the project root. The client build writes the Vite bundle to `client/dist`. The server build packages the Express application and worker in the local `sweety-server:local` Docker image. Start Docker Desktop before running the server build.

```powershell
npm.cmd run build:client
npm.cmd run build:server
```

## Initialize and seed

The API applies `schema.sql` at startup after PostgreSQL is ready. The schema changes are additive and repeatable. To apply it explicitly or add the fictional demo accounts, run these commands while the stack is up.

```sh
docker compose exec -T api npm run db:init
docker compose exec -T api npm run db:seed
```

The API can serve reports while Redis reconnects. The worker waits for a healthy API and Redis before starting. Redis uses password authentication, append-only persistence, and `noeviction` for queued jobs.

## Run tests and a manual reminder

Create the separate test database once in the Compose PostgreSQL service. The test profile builds the test image and exits after the backend and frontend suites.

```sh
docker compose exec -T postgres createdb -U sweety sweety_test
docker compose --profile test run --build --rm tests
```

Queue a reminder for today's application-local date and inspect the worker output.

```sh
docker compose exec -T api npm run reminder:enqueue
docker compose logs --tail 20 worker
```

Use `REMINDER_ENABLED=false` to disable the automatic schedule while keeping manual jobs available. The worker records aggregate counts for the chosen date in PostgreSQL and logs the execution outcome.
