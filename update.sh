#!/bin/sh
# Update a project that already uses the SDLC agent framework (macOS, Linux, WSL, Git Bash).
# Checks that Node 20+ is installed, offers to install it when it is not, then runs tools/update.mjs.
# Usage: ./update.sh <project-folder>   (asks for the folder when you give none)
#        ./update.sh --help             (lists the options)
SDLC_CALLER_DIR="$(pwd)"; export SDLC_CALLER_DIR
cd "$(dirname "$0")" || exit 1

node_ok() {
  command -v node >/dev/null 2>&1 && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' 2>/dev/null
}

if ! node_ok; then
  if command -v node >/dev/null 2>&1; then echo "Node $(node -v) is installed, but this framework needs Node 20 or newer."
  else echo "Node is not installed. This framework needs Node 20 or newer."; fi
  if command -v brew >/dev/null 2>&1; then
    echo "Homebrew is available. The command would be: brew install node"
    printf 'Run it now? [y/N] '
    read -r answer
    case "$answer" in
      y|Y|yes|YES) brew install node || exit 1 ;;
      *) echo "Install Node yourself (https://nodejs.org/en/download), then run ./update.sh again."; exit 1 ;;
    esac
  else
    echo "Install Node 20 or newer from https://nodejs.org/en/download (or with your package manager or nvm), then run ./update.sh again."
    exit 1
  fi
  if ! node_ok; then echo "Node 20 or newer is still not found. Open a new terminal and run ./update.sh again."; exit 1; fi
fi

exec node tools/update.mjs "$@"
