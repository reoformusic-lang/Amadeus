#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
MODEL="${OLLAMA_MODEL:-llama3.2}"
if ! command -v ollama >/dev/null 2>&1; then
  echo "Ollama was not found. Install it from https://ollama.com/download" >&2
  exit 1
fi
if ! ollama list | grep -q "^${MODEL}"; then
  echo "Downloading Ollama model ${MODEL} ..."
  ollama pull "${MODEL}"
fi
echo "Starting Amadeus local AI..."
echo "Open http://127.0.0.1:9502/#/app"
exec node server.mjs
