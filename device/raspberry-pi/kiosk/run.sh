#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"

# Vite's VITE_API_URL is a compile-time web variable, not automatically
# available to a native Python app. This kiosk uses the same Railway API.
export PERFUMIA_API_URL="${PERFUMIA_API_URL:-${VITE_API_URL:-https://perfumia-production.up.railway.app}}"

# Use both the ISD1820 module and Raspberry Pi USB microphone by default.
# Override explicitly (e.g. PERFUMIA_VOICE_MODE=usb bash run.sh) if needed.
export PERFUMIA_VOICE_MODE="${PERFUMIA_VOICE_MODE:-hybrid}"

# Helpful defaults when the app is launched from SSH while the Raspberry Pi desktop is already running.
if [[ -z "${DISPLAY:-}" && -z "${WAYLAND_DISPLAY:-}" && -S "/run/user/$(id -u)/wayland-0" ]]; then
  export XDG_RUNTIME_DIR="/run/user/$(id -u)"
  export WAYLAND_DISPLAY="wayland-0"
  export QT_QPA_PLATFORM="wayland"
fi

# Detect mixed kiosk releases before opening the GUI. This check neither calls
# Railway nor creates an order; it verifies local Python modules only.
if ! /usr/bin/python3 "$DIR/verify_kiosk.py"; then
  echo "PERFUMIA kiosk files are out of sync. Install all files from the same update ZIP." >&2
  exit 1
fi

exec /usr/bin/python3 "$DIR/app.py" "$@"
