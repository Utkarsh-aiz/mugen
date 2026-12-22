#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/home/kyokasuigetsu/Projects/mugen"
PORT="${PORT:-4173}"
URL="http://127.0.0.1:${PORT}/"

if ! curl -sf "$URL" >/dev/null 2>&1; then
  setsid node "${APP_DIR}/server.mjs" >/tmp/mugen.log 2>&1 < /dev/null &
  for _ in $(seq 1 30); do
    if curl -sf "$URL" >/dev/null 2>&1; then
      break
    fi
    sleep 0.1
  done
fi

if command -v brave >/dev/null 2>&1; then
  setsid brave --app="$URL" --class=MUGEN >/dev/null 2>&1 < /dev/null &
elif command -v firefox >/dev/null 2>&1; then
  setsid firefox --new-window "$URL" >/dev/null 2>&1 < /dev/null &
else
  xdg-open "$URL" >/dev/null 2>&1 &
fi
