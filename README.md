# MindCampus 

**MindCampus** is a full-stack campus mental wellness platform designed to give students accessible, stigma-free support—combining Gemini-powered AI chat with crisis detection, counsellor booking, an anonymous community feed, curated mental health resources, and real-time WebRTC video consultations.

**Live Demo:** https://mindcampus.onrender.com 

**Project's Demo Video** 

Link : https://drive.google.com/file/d/1d0v5fEadmCRIKXU21_v8whoiTvxy7bVM/view?usp=sharing

**Health Check:** https://mindcampus.onrender.com/health  

**API Docs (Swagger):** https://mindcampus.onrender.com/docs

## Key Features

- **Role-Based Authentication:** Secure JWT authentication (`HS256`) with `bcrypt` password hashing supporting separate **Student** and **Counsellor** workflows.
- **AI Support Chat & Crisis Detection:** Context-aware conversations powered by Google Gemini (`google-genai`), paired with sentiment analysis and automated crisis keyword detection that surfaces immediate help resources.
- **Counsellor Directory & Booking:** Browse campus counsellors by specialization and schedule online or in-person appointments.
- **Live Video Consultation & Screen Sharing:** Peer-to-peer WebRTC sessions (PeerJS) using authenticated WebSocket signaling tickets, TURN relay fallback for cross-network calls, in-call chat, private notes, and laptop screen sharing.
- **Anonymous Community Support:** Peer-support feed where students can share experiences anonymously with mood tags and likes.
- **Curated Wellness Resources:** Filterable mental health articles covering anxiety, stress, academic burnout, and sleep hygiene.

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React, Vite, Tailwind CSS, Lucide Icons, PeerJS (WebRTC) |
| **Backend** | Python, FastAPI, SQLAlchemy 2.x, Uvicorn, WebSockets, Pydantic |
| **Database** | PostgreSQL (Neon Serverless) for production; SQLite for local dev |
| **AI & Real-Time** | Google Gemini API (`google-genai`), WebSocket signaling, STUN/TURN (ExpressTURN) |
| **Deployment** | Render (Web Service) + Neon (PostgreSQL) |

## Project Structure

```text
MindCampus/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # auth, chat, appointments, community, resources
│   │   ├── core/            # config, database, security (JWT & bcrypt)
│   │   ├── models/          # SQLAlchemy models
│   │   ├── schemas/         # Pydantic schemas
│   │   ├── services/        # AI engine, sentiment engine, crisis detector
│   │   └── main.py          # FastAPI app, WebSocket signaling, static SPA serving
│   ├── requirements.txt
│   └── seed.py              # One-time demo data seeder (local/fresh DB only)
├── frontend/
│   ├── src/
│   │   ├── components/      # Navbar, BookingModal, CrisisModal
│   │   ├── context/         # AuthContext
│   │   ├── pages/           # Login, AIChat, CounsellorDirectory, VideoSession
│   │   └── services/        # Axios API client
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
├── start.sh
└── start-replit.sh
```

## Environment Variables

Configure these environment variables in your host (or local `.env`). **Never commit real secrets.**

| Variable | Required | Description |
|---|---|---|
| `ENVIRONMENT` | Yes | `development` or `production` (production rejects SQLite URLs) |
| `DATABASE_URL` | Yes | PostgreSQL connection string (`postgresql+psycopg2://...?sslmode=require`) |
| `JWT_SECRET` | Yes | Random secret string, **at least 32 characters** |
| `GEMINI_API_KEY` | Optional | Google Gemini API key for live AI responses |
| `GEMINI_MODE` | Yes | `auto` (uses Gemini when key is set, with fallback support) |
| `CORS_ORIGINS` | Optional | Comma-separated allowed origins when frontend is hosted separately |
| `VITE_TURN_USERNAME` | Optional | TURN server username for cross-network WebRTC video calls |
| `VITE_TURN_PASSWORD` | Optional | TURN server credential for cross-network WebRTC video calls |

## Deployment (Render + Neon PostgreSQL)

1. **Create a PostgreSQL Database on [Neon](https://www.google.com/search?q=https%3A%2F%2Fneon.com):**
   - Enable connection pooling and copy the connection string.
   - Use the `postgresql+psycopg2://` scheme for SQLAlchemy compatibility with `psycopg2-binary`, keeping `?sslmode=require`.
2. **Deploy a Web Service on [Render](https://render.com):**
   - **Runtime:** Python 3
   - **Build Command:**
     ```bash
     pip install -r backend/requirements.txt && cd frontend && npm ci && npm run build
     ```
   - **Start Command:**
     ```bash
     cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT
     ```
   - Add the environment variables listed above under **Environment**.
3. **Seed Initial Data (One-Time Only):**
   - On a fresh database, create a counsellor account (`role = 'COUNSELLOR'`), sample resources, and initial community posts once (via `backend/seed.py` or SQL). Do not re-run `seed.py` after real users register, as it clears existing tables.

## Local Development

```bash
cp .env.example backend/.env
# Update JWT_SECRET (32+ chars) and optional GEMINI_API_KEY in backend/.env
./start.sh
```

FastAPI serves both the `/api/v1/` backend and the built React SPA (`frontend/dist`) from the same origin, exposing `/health` for readiness checks.

## Security Highlights

- Passwords hashed with `bcrypt` (`passlib`).
- Production startup rejects SQLite URLs and enforces a 32+ character `JWT_SECRET`.
- WebSocket video signaling requires short-lived authenticated tickets tied to a scheduled online appointment.
- Security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `HSTS` in production) and API rate limiting.
- All secrets loaded via environment variables; `.gitignore` blocks `.env`, `*.db`, `node_modules/`, and build artifacts.

## Current Limitations & Future Scope

- **Scale-out Signaling:** WebSocket rooms and rate-limit buckets are currently stored in-memory (`WEB_CONCURRENCY=1`); migrating them to **Redis** would enable multi-worker horizontal scaling.
- **Persistent Call Data:** In-call chat messages and counsellor private notes are session-scoped and could be persisted to PostgreSQL.
- **Database Migrations:** Adding **Alembic** for schema versioning.
- **Admin Dashboard:** Adding an admin UI to manage counsellors and wellness resources without direct database queries.
- **Ephemeral TURN Credentials:** Issuing short-lived, JWT-protected TURN credentials from the backend instead of build-time `VITE_TURN_*` variables.

## Disclaimer

MindCampus provides supportive guidance and wellness resources and is **not** a substitute for professional medical or psychiatric care. In an emergency, contact your local crisis helpline or emergency services.
