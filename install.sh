#!/usr/bin/env bash
# One-time setup: udev rule + launcher in PATH + menu entry.
# Run setup-port.sh first to create ./dist.
set -e
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
chmod +x "$DIR/launch-ame-200.sh"

echo "== 1) udev rule for the Audota pedal (USB 0483:0004 normal, 0483:5703 boot)"
echo "   Run:"
echo "     sudo cp '$DIR/udev/99-audota-ame200.rules' /etc/udev/rules.d/99-audota-ame200.rules"
echo "     sudo udevadm control --reload-rules && sudo udevadm trigger"
echo "   (then unplug and replug the pedal)"

echo
echo "== 2) launcher in PATH"
mkdir -p "$HOME/.local/bin"
ln -sf "$DIR/launch-ame-200.sh" "$HOME/.local/bin/ame-200-pro-studio"
echo "   created: ~/.local/bin/ame-200-pro-studio"

echo
echo "== 3) menu entry (paths filled for this checkout)"
mkdir -p "$HOME/.local/share/applications"
sed "s|__DIR__|$DIR|g" "$DIR/ame-200-pro-studio.desktop" > "$HOME/.local/share/applications/ame-200-pro-studio.desktop"
echo "   written: ~/.local/share/applications/ame-200-pro-studio.desktop"

echo
echo "Start from a terminal:  ame-200-pro-studio"
