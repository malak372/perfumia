#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"

# Vite's VITE_API_URL is a compile-time web variable, not automatically
# available to a native Python app. This kiosk uses the same Railway API.
export PERFUMIA_API_URL="${PERFUMIA_API_URL:-${VITE_API_URL:-https://perfumia-production.up.railway.app}}"

# Helpful defaults when the app is launched from SSH while the Raspberry Pi desktop is already running.
if [[ -z "${DISPLAY:-}" && -z "${WAYLAND_DISPLAY:-}" && -S "/run/user/$(id -u)/wayland-0" ]]; then
  export XDG_RUNTIME_DIR="/run/user/$(id -u)"
  export WAYLAND_DISPLAY="wayland-0"
  export QT_QPA_PLATFORM="wayland"
fi

exec /usr/bin/python3 "$DIR/app.py" "$@"
