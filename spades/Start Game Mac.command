#!/bin/sh
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js from https://nodejs.org first, then double-click this again."
  read -r _
  exit 1
fi
(sleep 2; open http://localhost:3000) &
node server.js
