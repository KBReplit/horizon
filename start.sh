#!/bin/sh
# Horizon V1 — launcher for macOS / Linux / Chromebook (Linux container).
# Plug the drive in, copy this folder into Linux files if your system
# won't run programs straight off the drive, then run: sh start.sh
# The bundled portable Node.js (portable/node-linux.tar.xz) is unpacked
# on first run, so the machine does not need Node.js installed.
cd "$(dirname "$0")" || exit 1

# Portable Node.js for Linux, if bundled — unpack on first run.
if [ ! -x "$PWD/portable/node-linux/bin/node" ] && [ -f "$PWD/portable/node-linux.tar.xz" ]; then
  echo "First run: unpacking portable Node.js (one time only)..."
  tar --no-same-owner -xJf "$PWD/portable/node-linux.tar.xz" -C "$PWD/portable" || exit 1
  for d in "$PWD"/portable/node-v*-linux-x64; do
    [ -d "$d" ] && mv "$d" "$PWD/portable/node-linux"
  done
fi
if [ -x "$PWD/portable/node-linux/bin/node" ]; then
  export PATH="$PWD/portable/node-linux/bin:$PATH"
elif [ -x "$PWD/portable/node/bin/node" ]; then
  export PATH="$PWD/portable/node/bin:$PATH"
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Horizon needs Node.js — install it from https://nodejs.org"
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installing dependencies (first run only, needs internet)..."
  npm install || exit 1
fi

echo "Starting Horizon V1..."
node server.js &
SERVER_PID=$!

# Wait until the server answers on port 8080 (max ~30s).
i=0
while [ "$i" -lt 30 ]; do
  if node -e "require('net').connect(8080,'127.0.0.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))" 2>/dev/null; then
    break
  fi
  sleep 1
  i=$((i + 1))
done

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:8080/" >/dev/null 2>&1 &
elif command -v open >/dev/null 2>&1; then
  open "http://localhost:8080/" >/dev/null 2>&1 &
fi

echo "Horizon V1 is running at http://localhost:8080/ (Ctrl+C to stop)"
wait "$SERVER_PID"
