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
pip install -r requirements.txt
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
