#!/usr/bin/env bash
# Avvia AME-200 Pro Studio (port Linux) - versione 1.3.0, Electron 31.7.3
set -e
# Resolve symlinks so the launcher also works when invoked via a PATH symlink
SRC="${BASH_SOURCE[0]}"
while [ -h "$SRC" ]; do
  D="$(cd -P "$(dirname "$SRC")" && pwd)"
  SRC="$(readlink "$SRC")"
  [[ "$SRC" != /* ]] && SRC="$D/$SRC"
done
DIR="$(cd -P "$(dirname "$SRC")" && pwd)"
cd "$DIR/dist"
exec ./ame-200-pro-studio --no-sandbox "$@"
