#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export ENVIRONMENT="${ENVIRONMENT:-production}"

python -m pip install --quiet -r "$ROOT_DIR/backend/requirements.txt"

if [[ -f "$ROOT_DIR/frontend/package-lock.json" ]]; then
  npm --prefix "$ROOT_DIR/frontend" ci
else
  npm --prefix "$ROOT_DIR/frontend" install
fi
npm --prefix "$ROOT_DIR/frontend" run build

cd "$ROOT_DIR/backend"
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
