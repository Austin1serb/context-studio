#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js 22 or newer, then reopen Context Studio."
  exit 1
fi
echo "Context Studio opens in your browser. Press Control-C here to stop it."
echo "Press Return to preview local sessions and make backups."
echo "To save or restore, first quit ChatGPT, Codex and any running Codex sessions."
printf 'Type EDIT for offline editing, or press Return to preview: '
IFS= read -r mode
export CONTEXT_STUDIO_ALLOW_DIRECT_WRITE=0
if [ "$mode" = EDIT ]; then
  export CONTEXT_STUDIO_ALLOW_DIRECT_WRITE=1
  echo "Keep Codex closed until you finish editing and stop this server."
fi
export CONTEXT_STUDIO_PORT=0
exec node --no-warnings server.mjs --open
