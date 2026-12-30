#!/usr/bin/env bash
set -eu
if ! curl -fsS http://127.0.0.1:4317/api/feed >/dev/null 2>&1; then
  nohup node --watch server.js > /tmp/one-ward-preview.log 2>&1 </dev/null &
fi
