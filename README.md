# Sweety – Blood Glucose Tracker

A full-stack glucose journal built for the Kenpath Junior Full Stack Developer assignment. It uses React and Vite, an Express API, and PostgreSQL.

## Features

- Email registration and login with bcrypt password hashing and signed JWT sessions.
- Create, list, edit, and delete readings. Each user's data is scoped to their account.
- Four supported daily time slots, one reading per slot per day, and a 40–600 mg/dL whole-number range.
- Daily, month-to-date, and previous-calendar-month reports with count, high, low, and average (rounded to one decimal).
- Friendly empty states, a monthly average chart, and paginated reading history.
- Seed script for a demo account and sample readings.

## Requirements

Node.js 20 or newer, npm, and PostgreSQL 14 or newer. You can run PostgreSQL with Postgres.app on macOS or with Docker Compose.

## Setup

1. Install dependencies from the project root:

   ```bash
   npm install
   npm install --prefix backend
   npm install --prefix frontend
   ```

2. Copy `.env.example` to `backend/.env` and replace `JWT_SECRET` with a random value. Generate one with:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Start PostgreSQL and create the `sweety` database.

   **Postgres.app on macOS:** Open Postgres.app, initialize a server if needed, and make sure it says **Running**. Then run these commands from the project root:

   ```bash
   /Applications/Postgres.app/Contents/Versions/latest/bin/createdb sweety
   /Applications/Postgres.app/Contents/Versions/latest/bin/psql -d sweety -f backend/schema.sql
   ```

   In `backend/.env`, set `DATABASE_URL` to `postgresql://YOUR_MAC_USERNAME@localhost:5432/sweety`, replacing `YOUR_MAC_USERNAME` with the value printed by `whoami` in Terminal. Postgres.app's default local setup uses your macOS account name and no password.

   **Docker Compose:** Run `docker compose up -d postgres`. The `DATABASE_URL` in `.env.example` is already configured for the included Compose database. Create the tables with:

   ```bash
   docker compose exec -T postgres psql -U postgres -d sweety < backend/schema.sql
   ```

4. (Optional) Create the demo account and sample readings:

   ```bash
   npm run seed --prefix backend
   ```

   Demo logins: `demo01@sweety.app` through `demo10@sweety.app`; all use `SweetyDemo123!`. Each demo account has fictional readings for today, the current month, and the previous month.

5. Start the frontend and API together from the project root:

   ```bash
   npm run dev
   ```

   Frontend: http://localhost:5173 · API: http://localhost:4000 · Health check: http://localhost:4000/api/health

## Environment variables

The backend reads `PORT`, `DATABASE_URL`, `JWT_SECRET`, and `CLIENT_URL` from `backend/.env`. The frontend reads `VITE_API_ORIGIN` at build time; its default is `http://localhost:4000`. Change it in `frontend/.env` only if the API uses a different address.

`.env.example` contains development defaults and a placeholder secret only. Never commit `backend/.env` or a real secret.

## Deploy on Render

The root `render.yaml` Blueprint defines a static frontend, an Express API, and a PostgreSQL database. The API initializes the database schema and demo accounts on startup. To deploy, sign in to Render, choose **New → Blueprint**, connect this GitHub repository, and apply the Blueprint. Render supplies the service URLs, database connection string, and a generated JWT secret through environment variables.

The Blueprint uses free resources for an assessment demo. Free API services can sleep when idle, and Render's free PostgreSQL database expires after 30 days. The seeded accounts and readings are fictional test data. Do not store real patient data in this demo deployment. See [Render's free instance limitations](https://render.com/docs/free).

## Tests and production build

From the project root:

```bash
npm test
npm run build
```

`npm test` runs the backend validation tests with Node's built-in test runner. `npm run build` creates the production frontend bundle in `frontend/dist`.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/readings?page=1&limit=20`, `POST /api/readings`
- `GET /api/readings/:id`, `PUT /api/readings/:id`, `DELETE /api/readings/:id`
- `GET /api/reports?date=YYYY-MM-DD`
- `GET /api/health`

Reading and report routes require `Authorization: Bearer <token>`.

## Notes and assumptions

- Each account can have one reading for each of the four named time slots per calendar date. The four allowed slots and database uniqueness constraint enforce the four-reading daily maximum.
- “Monthly” means the complete calendar month immediately before the selected date's month. Month-to-date includes the selected date.
- Empty report statistics are returned as `null`; the UI displays a friendly empty state.
- The chart plots daily averages for dates with readings in the selected month through the selected report date.
- With more time, I would add database migrations, rate limiting, session revocation, and frontend interaction tests.

## Submission walkthrough

Capture a 2–3 minute screen recording showing account creation or demo login, adding/editing/deleting a reading, a validation error, and daily/month-to-date/previous-month reports. Use clearly identified test data for the walkthrough.
