#!/usr/bin/env bash
# Build a runnable Linux port of AME-200 Pro Studio from the official Windows installer.
# The pedal software ships only as a Windows (and macOS) installer, but the app is
# Electron, so the JS payload runs natively on Linux on top of a stock Electron runtime.
#
# What it does:
#   1. unpack the official "AME-200 Pro Studio Vx_y_z Setup_WIN.zip"
#   2. unpack the NSIS installer inside it (7-Zip reads NSIS-3 Unicode natively)
#   3. unpack $PLUGINSDIR/app-64.7z (the real Electron app payload)
#   4. download the matching Electron linux-x64 runtime from GitHub releases
#   5. assemble ./dist (stock Electron binary renamed + unmodified app.asar)
#
# Needs: 7z (7-Zip >= 17) and curl. Nothing else.
#
# Usage:  ./setup-port.sh /path/to/"AME-200 Pro Studio V1_3_0 Setup_WIN.zip" [ELECTRON_VERSION]
#
# Electron version note: v1.3.0 embeds Electron 31.7.3 (default here). If you use a
# newer installer, check the Electron version it embeds and pass it as 2nd argument.

set -euo pipefail
ELECTRON_VERSION="${2:-31.7.3}"
INSTALLER_ZIP="${1:-AME-200 Pro Studio V1_3_0 Setup_WIN.zip}"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORK="$DIR/work"

command -v 7z >/dev/null || { echo "error: 7z (7-Zip) is required"; exit 1; }
command -v curl >/dev/null || { echo "error: curl is required"; exit 1; }
[ -f "$INSTALLER_ZIP" ] || {
  echo "error: installer zip not found: $INSTALLER_ZIP"
  echo "download it from https://en.audota.com/products/ame-200-pro (Downloads section)"
  exit 1
}

echo "== 1) unpack the official zip"
mkdir -p "$WORK"
7z x -y -o"$WORK" "$INSTALLER_ZIP" >/dev/null
EXE=$(find "$WORK" -maxdepth 1 -name '*Setup*.exe' | head -1)
[ -n "$EXE" ] || { echo "error: no setup exe inside the zip"; exit 1; }

echo "== 2) unpack the NSIS installer"
7z x -y -o"$WORK/nsis" "$EXE" ':\$PLUGINSDIR\app-64.7z' >/dev/null 2>&1 || \
7z x -y -o"$WORK/nsis" "$EXE" '$PLUGINSDIR/app-64.7z' >/dev/null
APP7Z=$(find "$WORK/nsis" -name 'app-64.7z' | head -1)
[ -n "$APP7Z" ] || { echo "error: app-64.7z not found in the installer"; exit 1; }

echo "== 3) unpack the app payload"
rm -rf "$WORK/app"
7z x -y -o"$WORK/app" "$APP7Z" >/dev/null
ASAR=$(find "$WORK/app" -name 'app.asar' | head -1)
[ -n "$ASAR" ] || { echo "error: app.asar not found in the payload"; exit 1; }
APPDIR=$(dirname "$ASAR")

echo "== 4) download Electron ${ELECTRON_VERSION} linux-x64"
EZIP="$WORK/electron-linux-x64.zip"
[ -f "$EZIP" ] || curl -fL -o "$EZIP" \
  "https://github.com/electron/electron/releases/download/v${ELECTRON_VERSION}/electron-v${ELECTRON_VERSION}-linux-x64.zip"

echo "== 5) assemble ./dist"
rm -rf "$DIR/dist"
mkdir -p "$DIR/dist"
7z x -y -o"$DIR/dist" "$EZIP" >/dev/null
mv "$DIR/dist/electron" "$DIR/dist/ame-200-pro-studio"
cp -r "$APPDIR/resources/." "$DIR/dist/resources/"
[ -d "$DIR/dist/resources/app.asar.unpacked" ] && chmod -R u+w "$DIR/dist/resources/app.asar.unpacked"
chmod +x "$DIR/dist/ame-200-pro-studio"

echo
echo "done. dist/ is ready (app.asar unmodified)."
echo "next: install the udev rule (see install.sh), then:"
echo "  ./install.sh && ame-200-pro-studio"
