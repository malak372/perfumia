# PERFUMIA · Live Touch Atelier · Raspberry Pi 5

A native, animated PyQt5 kiosk designed for 7-inch landscape touchscreens (800×480 / 1024×600). This version **replaces the previous 3-question offline preview** with a journey that talks to the **same NestJS API as the existing customer website**.

## What works

- Live catalog from `GET /user/perfumes` (all active perfumes, including out-of-stock); only in-stock candidates can be recommended or ordered.
- The web GiftFinder's actual profile choices: **name (required)**, optional age and occasion, and a fragrance budget.
- The same two-path taste decision: **I know their taste** (live fragrance families and live notes; optional dislikes), or **Help me discover** (optional personality and personal style). Optional further details on both paths.
- `POST /user/recommendations` with **the exact DTO fields and equivalent description mapping used by the React GiftFinder**. Shows up to three real server-selected recommendations (AI or server-side rule fallback) with live name, brand, family, price, and reason. Displays actual remote product images when safely accessible; otherwise uses the drawn perfume bottle.
- Product selection, text / no-message personalization, and a real guest order via `POST /user/orders` using `source: "KIOSK"` and the `x-guest-token` returned by recommendations.
- Standalone English/Arabic touch keyboard for entering names, age, email, phone, and optional written messages. Physical keyboard input works too.
- Clear offline / failed API states and retry. Transient session data remains in RAM and resets after inactivity.

### Important production boundaries

- **Creating an order is NOT a preview.** The existing backend creates a `PENDING_PAYMENT` order and reserves inventory, so do not press **Create order · live** on production just to test the graphics.
- **This kiosk does NOT collect card details locally, operate the gripper, dispense perfume, or print QR codes.** It can request hosted Stripe Checkout; only the signed Stripe webhook can confirm payment and allow the separate paid-hardware bridge to start.
- **Voice (manual STOP)**: `bash run.sh` now defaults to `PERFUMIA_VOICE_MODE=pi_i2s`, using a **kernel-configured INMP441 digital I2S microphone** via ALSA. It records until STOP (no software timer). PLAY VOICE uses a configured MAX98357A audio output. Before Stripe checkout, the kiosk creates a VOICE order and uploads the WAV or compressed Ogg/Opus to `POST /user/orders/:id/personalization/voice`; Stripe starts only after `{voiceReady:true}`. The backend stores the private audio path and the existing `/gift/:token` endpoint produces a short-lived audio URL for the recipient. The backend still has a **10 MB per-file upload limit**, and recordings are ultimately limited by storage size. `ffmpeg` is required for compressing longer recordings. On a Raspberry Pi 5, the two I2S devices need compatible ALSA/device-tree configuration — `dtparam=i2s=on` alone doesn't create an input device, and loading two overlays separately can conflict. See `SETUP_PI_I2S_AR.md`. Legacy ISD1820 only is explicitly selected via `PERFUMIA_VOICE_MODE=isd1820` and CANNOT upload recordings.

- For audio and verified paid-job LED commands, start one `src/main.py --mode live` hardware agent with the correct secret and serial port. `--mode audio` is safe for local voice tests but intentionally does not process paid jobs. Read `SETUP_ISD1820_AR.md` in the project ZIP for full wiring and setup.
- The app requires Wi-Fi/Internet to retrieve perfume inventory and recommendations. **It never fabricates catalog entries or recommendations** when the API is unreachable.
- Do not put tokens or passwords into kiosk files. No environment secret is bundled with this patch.

## Install on the Raspberry Pi

Extract the patch ZIP at the **project root** so paths end up under:

```
device/raspberry-pi/kiosk/app.py
device/raspberry-pi/kiosk/api_client.py
```

On Raspberry Pi in the graphical desktop session:

```bash
cd ~/perfumia/device/raspberry-pi/kiosk
bash install.sh
/usr/bin/python3 app.py --windowed
```

Then launch full-screen:

```bash
bash run.sh
```

Optionally auto-start after desktop login:

```bash
bash install.sh --autostart
```

The installer handles `python3-pyqt5` and `qtwayland5` from Raspberry Pi OS. The network code uses **Python's standard library**, no extra pip package needed.

## API address

The kiosk defaults to the same published backend hardcoded in the uploaded website's `src/shared/api.ts`:

```
https://perfumia-production.up.railway.app
```

You can override it (HTTPS only) on the Pi:

```bash
PERFUMIA_API_URL=https://your-deployment.example.com bash run.sh
```

Only a publicly available HTTPS backend is supported. The kiosk does not use localhost as its default.

## Test and troubleshoot

Before using the real order button, first check the read-only endpoint in the Pi terminal:

```bash
curl -i https://perfumia-production.up.railway.app/user/perfumes
/usr/bin/python3 -m unittest -v test_api_client
```

- If the app shows **Retry connection**, verify internet, DNS, Railway uptime and certificate validation.
- If there are **no scent families/notes**, check that active perfumes have available bins and nonempty `fragranceFamily` / `notes` values in the database.
- If recommendations fail for the budget, ensure stock exists and raise the maximum fragrance budget.
- If `PyQt5` is missing, run `bash install.sh`.
- If a live order times out, **check its status on the backend before retrying**. The server may already have created it.
- To disable the automatic launch:

```bash
rm -f ~/.config/autostart/perfumia-kiosk.desktop
```

`device/raspberry-pi/src/main.py`, the API source, the React source and hardware firmware are unchanged by this patch. No deployment is needed for the existing API endpoints; the Pi must have connectivity to the already deployed backend.
