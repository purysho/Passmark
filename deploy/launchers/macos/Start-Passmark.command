#!/bin/sh
# Passmark one-click launcher (macOS). Double-click in Finder (or right-click > Open the first time).
# It only prepares deploy/.env (fresh random secrets, if missing), runs
# "docker compose up -d --build" inside deploy/ and opens http://127.0.0.1:5678.
cd "$(dirname "$0")" || exit 1
ROOT="$(pwd)"
if [ ! -f "$ROOT/deploy/compose.yaml" ]; then
  echo "Could not find deploy/compose.yaml next to this file."
  echo "Unzip the whole archive first, then double-click Start-Passmark.command inside the Passmark folder."
  printf "Press Return to close."; read -r _; exit 1
fi
if ! command -v docker >/dev/null 2>&1; then
  echo "Passmark needs Docker Desktop for Mac: https://www.docker.com/products/docker-desktop/"
  echo "Install it, open it once, then double-click Start-Passmark.command again."
  printf "Press Return to close."; read -r _; exit 1
fi
if [ ! -f "$ROOT/deploy/.env" ]; then
  sh "$ROOT/deploy/launchers/init-env.sh" || { printf "Press Return to close."; read -r _; exit 1; }
fi
cd "$ROOT/deploy" || exit 1
echo "Starting the Passmark demo. The first run pulls images and can take a few minutes..."
if ! docker compose up -d --build; then
  echo "Docker Compose failed. See the messages above."
  printf "Press Return to close."; read -r _; exit 1
fi
open "http://127.0.0.1:5678" 2>/dev/null || true
echo ""
echo "Passmark demo is starting at http://127.0.0.1:5678 (loopback only)."
echo "Import workflows from the workflows folder: Workflows > Import from File."
echo "Stop it later with:  cd deploy && docker compose down"
printf "Press Return to close."; read -r _
