#!/bin/bash
set -e

APP_DIR="$(cd "$(dirname "$0")" && pwd)"
HOST="127.0.0.1"
PORT="${PORT:-8080}"
URL="http://localhost:${PORT}"

is_listening() {
  python3 - "$HOST" "$PORT" <<'PY'
import socket, sys
host, port = sys.argv[1], int(sys.argv[2])
s = socket.socket()
s.settimeout(0.4)
try:
    s.connect((host, port))
    sys.exit(0)
except OSError:
    sys.exit(1)
finally:
    s.close()
PY
}

if ! is_listening; then
  echo "Starting Iron Rails on ${URL} ..."
  cd "$APP_DIR"
  nohup python3 -m http.server "$PORT" --bind "$HOST" > "${APP_DIR}/.server.log" 2>&1 &
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    sleep 0.15
    if is_listening; then
      break
    fi
  done
else
  echo "Iron Rails is already running on ${URL}."
fi

echo "Open in your browser: ${URL}"
