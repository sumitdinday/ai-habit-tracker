# AI Habit Tracker

A full-stack habit tracking application using Next.js, FastAPI, MongoDB and natural language processing. Log daily habits in plain English and review structured activity, scores and progress.

## Features

- Natural-language habit logging and classification (study, exercise, sleep and other habits)
- Habit insights and suggestions, with optional OpenAI integration and fallback insights
- User registration and JWT authentication
- Edit and delete entries, dashboard summaries and progress tracking
- XP, levels and badges

## Local setup

### Prerequisites

- Python 3 and Node.js/npm
- A running local MongoDB instance, or an accessible MongoDB connection string

### Backend

From the repository root:

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements-railway.txt
export MONGO_URL="mongodb://localhost:27017"
export SECRET_KEY="$(python -c 'import secrets; print(secrets.token_hex(32))')"
python -m uvicorn app.main:app --reload --port 8001
```

The backend uses the `habit_tracker` database. Change `MONGO_URL` to your own database connection string if needed. The `OPENAI_API_KEY` environment variable is optional; without it, the application uses fallback insights. Google sign-in requires a configured `GOOGLE_CLIENT_ID`. Never commit real credentials or API keys.

Open [http://127.0.0.1:8001/docs](http://127.0.0.1:8001/docs) for the interactive API documentation.

### Authentication and dashboard regression tests

From the backend directory with the virtual environment active:

```bash
pip install -r requirements-test.txt
python -m unittest discover -s tests -v
```

Tests exercise registration, login, JWT-protected dashboard access, wrong credentials,
missing Google configuration and database failures using synthetic accounts, an
in-memory test database and mocked external services; no live MongoDB is required.
The study streak counts distinct consecutive study dates, remains active
when the most recent qualifying day is yesterday, and resets after a missed day.

### Frontend

In a separate terminal, from the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000). The development frontend defaults to `http://127.0.0.1:8001`. For production, set `NEXT_PUBLIC_API_URL` to the live, HTTPS backend URL before building; production must not point to users' localhost. Google sign-in also requires a matching `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and backend `GOOGLE_CLIENT_ID`. If login reports an unavailable service, check the backend root URL first and restore its existing deployment and database connection before redeploying the frontend.

To run frontend authentication regression checks, run `npm run test:auth` from `frontend`.

## Separate Vercel backend (Hobby)

The backend directory also serves as a standalone FastAPI project. Existing
Railway/Render and regular local setup install requirements-railway.txt, which
includes the full optional NLP libraries. The separate Vercel project installs
the lean requirements.txt and uses main.py (Python 3.12); it deliberately uses
local rule-based habit extraction, sentiment and coaching instead of
spaCy, Transformers/Torch, or billed external AI calls. All application routes
remain the same.

In a **new** Vercel project, import this repository and set Root Directory to
backend, Framework Preset to FastAPI, with Build/Install/Output overrides unset.
Use the existing free project plan. Do not connect the old Railway database
unless intentionally migrating its data. The new MongoDB Atlas database starts
empty; old accounts will not work until recreated (no migration is implied).

Configure these backend environment variables before deploying:

- MONGO_URL: private Atlas SRV connection string for the new cluster, using a
  database user limited to habit_tracker. Store as a secret.
- SECRET_KEY: fresh independent random JWT signing key of at least 32 characters.
  Generate with python -c 'import secrets; print(secrets.token_hex(32))'
  and store as a secret. Do not reuse the old key or commit it.
- ALLOWED_ORIGINS: exact production origin https://ai-habit-tracker-t7sz.vercel.app;
  append only deliberately approved HTTPS frontend origins separated by commas.
  No wildcard.
- GOOGLE_CLIENT_ID: optional, only if configured and paired with the existing
  frontend's matching public Google OAuth client ID.

Missing or invalid backend secret, Atlas URL or frontend origin fails closed.
After deploying, first verify the backend root, then registration, login,
dashboard access and habit logging with a synthetic test account. Once verified,
set the existing frontend NEXT_PUBLIC_API_URL to the new backend's public HTTPS
origin and redeploy the frontend; leave Railway deployment and data untouched.
No secret belongs in a NEXT_PUBLIC_* variable.

For local testing of the same lean dependency set, create a clean virtual
environment in backend and install requirements.txt plus requirements-test.txt.
Run python -m unittest discover -s tests -v. The Vercel test exercises the
production entrypoint with synthetic settings and a mocked isolated MongoDB,
without external services. Live Atlas connectivity must still be verified.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/register` | Create a user |
| POST | `/login` | Authenticate and receive a JWT |
| POST | `/analyze` | Process and save a habit entry |
| PUT | `/entry/{entry_id}` | Update an entry |
| DELETE | `/entry/{entry_id}` | Delete an entry |
| GET | `/dashboard` | View progress summaries |
| GET | `/profile` | View user progress |
| POST | `/chat` | Request habit-related tips |

Authenticated endpoints require a valid bearer token.
