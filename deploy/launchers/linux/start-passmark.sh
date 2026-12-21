#!/bin/sh
# Passmark one-click launcher (Linux). Run:  ./start-passmark.sh
# It only prepares deploy/.env (fresh random secrets, if missing), runs
# "docker compose up -d --build" inside deploy/ and opens http://127.0.0.1:5678.
cd "$(dirname "$0")" || exit 1
ROOT="$(pwd)"
if [ ! -f "$ROOT/deploy/compose.yaml" ]; then
  echo "Could not find deploy/compose.yaml next to this file. Extract the whole archive first."
  exit 1
fi
if ! command -v docker >/dev/null 2>&1; then
  echo "Passmark needs Docker Engine with the Compose v2 plugin: https://docs.docker.com/engine/install/"
  echo "Install it, make sure your user can run 'docker compose', then run ./start-passmark.sh again."
  exit 1
fi
if [ ! -f "$ROOT/deploy/.env" ]; then
  sh "$ROOT/deploy/launchers/init-env.sh" || exit 1
fi
cd "$ROOT/deploy" || exit 1
echo "Starting the Passmark demo. The first run pulls images and can take a few minutes..."
if ! docker compose up -d --build; then
  echo "Docker Compose failed. See the messages above."
  exit 1
fi
( xdg-open "http://127.0.0.1:5678" >/dev/null 2>&1 || true ) &
echo "Passmark demo is starting at http://127.0.0.1:5678 (loopback only)."
echo "Import workflows from the workflows folder: Workflows > Import from File."
echo "Stop it later with:  cd deploy && docker compose down"
