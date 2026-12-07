#!/usr/bin/env bash
# Avvia AME-200 Pro Studio (port Linux) - versione 1.3.0, Electron 31.7.3
set -e
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR/dist"
exec ./ame-200-pro-studio --no-sandbox "$@"
