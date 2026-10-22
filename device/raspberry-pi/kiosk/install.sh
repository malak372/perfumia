#!/usr/bin/env bash
# Install a native desktop application launcher for the current Raspberry Pi user.
set -euo pipefail

APP_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PYTHON_BIN="/usr/bin/python3"
AUTOSTART=0
if [[ "${1:-}" == "--autostart" ]]; then
  AUTOSTART=1
elif [[ $# -gt 0 ]]; then
  printf 'Usage: bash install.sh [--autostart]\n' >&2
  exit 2
fi

# Raspberry Pi OS Trixie uses Wayland; QtWayland lets the Qt app open natively.
if ! "$PYTHON_BIN" -c 'from PyQt5.QtWidgets import QApplication' >/dev/null 2>&1 \
   || ! dpkg-query -W -f='${Status}' qtwayland5 2>/dev/null | grep -q 'install ok installed'; then
  echo 'Installing native PyQt5 / Wayland support from Debian/Raspberry Pi OS...'
  sudo apt-get update
  sudo apt-get install -y python3-pyqt5 qtwayland5
fi

# Noto Arabic improves letter shaping and legibility on the 7-inch display.
if command -v fc-match >/dev/null 2>&1; then
  if ! fc-match -f '%{family}\n' 'Noto Sans Arabic' | grep -q 'Noto Sans Arabic' \
     || ! fc-match -f '%{family}\n' 'Noto Naskh Arabic' | grep -q 'Noto Naskh Arabic'; then
    echo 'Installing Arabic font support...'
    sudo apt-get update
    sudo apt-get install -y fonts-noto-core
  fi
fi

mkdir -p "$HOME/.local/share/applications"
cat > "$HOME/.local/share/applications/perfumia-kiosk.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=PERFUMIA Atelier
Comment=Native interactive fragrance experience for the Raspberry Pi touch screen
Exec=/usr/bin/env bash "$APP_DIR/run.sh"
Path=$APP_DIR
Icon=$APP_DIR/perfumia-icon.png
Terminal=false
Categories=Education;Utility;
StartupNotify=true
EOF

if [[ "$AUTOSTART" -eq 1 ]]; then
  mkdir -p "$HOME/.config/autostart"
  cp "$HOME/.local/share/applications/perfumia-kiosk.desktop" "$HOME/.config/autostart/perfumia-kiosk.desktop"
  echo 'Auto-start enabled (after graphical desktop login).'
fi

printf '\nPERFUMIA is installed for user: %s\n' "$USER"
printf 'Open it from the applications menu: PERFUMIA Atelier\n'
printf 'Or from the Raspberry Pi desktop terminal:\n'
printf '  bash "%s/run.sh"\n' "$APP_DIR"
if [[ "$AUTOSTART" -eq 0 ]]; then
  printf 'To enable auto-start later: bash "%s/install.sh" --autostart\n' "$APP_DIR"
fi
