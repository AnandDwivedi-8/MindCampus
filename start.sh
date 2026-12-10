#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
VENV_DIR="$BACKEND_DIR/.venv"

if [[ ! -d "$VENV_DIR" ]]; then
  echo "[start.sh] Python virtual environment not found at $VENV_DIR"
  echo "[start.sh] Creating virtual environment..."
  python3 -m venv "$VENV_DIR"
fi

source "$VENV_DIR/bin/activate"

if [[ -f "$BACKEND_DIR/requirements.txt" ]]; then
  echo "[start.sh] Installing backend dependencies..."
  pip install --quiet -r "$BACKEND_DIR/requirements.txt"
fi

cd "$BACKEND_DIR"

echo "[start.sh] Starting FastAPI backend..."
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

cd "$FRONTEND_DIR"
if [[ ! -d node_modules ]]; then
  echo "[start.sh] Installing frontend dependencies..."
  npm install
fi

echo "[start.sh] Starting Vite frontend..."
npm run dev &
FRONTEND_PID=$!

cleanup() {
  echo "[start.sh] Stopping processes..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
  exit 0
}

trap cleanup EXIT INT TERM

echo "[start.sh] Backend PID: $BACKEND_PID"
echo "[start.sh] Frontend PID: $FRONTEND_PID"
echo "[start.sh] Services are running. Press Ctrl+C to stop."

wait "$BACKEND_PID" "$FRONTEND_PID"
