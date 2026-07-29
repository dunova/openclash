#!/bin/sh
set -eu

ROOT="/Volumes/AI/openclash/local_subscription"
PYTHON="/opt/homebrew/opt/python@3.13/libexec/bin/python3"

cd "$ROOT"
exec "$PYTHON" -m http.server 18090 --bind 127.0.0.1
