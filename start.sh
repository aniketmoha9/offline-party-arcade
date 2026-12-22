#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-8000}"
if command -v uv >/dev/null 2>&1; then
  exec uv run python server.py
elif [ -x "$HOME/.local/bin/uv" ]; then
  exec "$HOME/.local/bin/uv" run python server.py
else
  exec .venv/bin/python server.py
fi
