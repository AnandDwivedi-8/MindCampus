# MindCampus AI

MindCampus is a campus wellness platform with authenticated chat, crisis-resource
guidance, counselling appointments, community support, and online sessions.

## Replit deployment

### Upload checklist

Import the project root containing these files and folders:

```text
.replit
.replit.nix
.env.example
README.md
start-replit.sh
backend/
frontend/
```

Do not upload or commit any of these local/generated items:

```text
.env
backend/.env
backend/*.db
.venv/
node_modules/
frontend/node_modules/
frontend/dist/
frontend/certs/
*.log
```

The repository `.gitignore` excludes these items.

### Replit setup

1. Import this project into Replit.
2. Create or connect a persistent PostgreSQL database.
3. Add these Secrets in **Tools > Secrets**:
   - `ENVIRONMENT=production`
   - `JWT_SECRET`: a random value of at least 32 characters.
   - `GEMINI_API_KEY`: the Gemini key for live AI responses (optional when using fallback mode).
   - `DATABASE_URL`: the persistent PostgreSQL connection string.
   - `GEMINI_MODE=auto`
   - `CORS_ORIGINS`: comma-separated allowed frontend origins when using a separate frontend domain.
4. Run the Replit deployment. The `start-replit.sh` entrypoint installs backend dependencies, builds the Vite frontend, and starts FastAPI on Replit's `PORT`.

The API key is never bundled into the frontend or committed to source control.
If a key was previously stored in a local `.env` file, revoke it and create a
replacement before deployment.

## Local development

```bash
cp .env.example backend/.env
# Set a strong JWT_SECRET in backend/.env
./start.sh
```

The production-style application is served from `backend/app/main.py`; when a
frontend build exists, FastAPI serves it from the same origin and also exposes
`/health` for deployment checks.
