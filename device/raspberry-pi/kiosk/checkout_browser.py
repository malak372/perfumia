"""Open Stripe-hosted payment on the actual Raspberry Pi display (never process card data locally).

Requires the desktop's Chromium browser. Stripe webhook/order status on the server
is the ONLY confirmation of payment; the browser opening is not a success signal.
"""
from __future__ import annotations
import os
import shutil
import subprocess
from urllib.parse import urlsplit


class CheckoutBrowserError(RuntimeError):
    pass


def is_stripe_checkout(url: str) -> bool:
    try:
        u = urlsplit(url)
        return u.scheme == 'https' and u.hostname == 'checkout.stripe.com' and not u.username and not u.password and bool(u.path.strip('/'))
    except (TypeError, ValueError):
        return False


def open_on_kiosk(url: str) -> subprocess.Popen:
    if not is_stripe_checkout(url):
        raise CheckoutBrowserError('Only a verified Stripe Checkout URL can be opened.')
    browser = next((shutil.which(name) for name in ('chromium', 'chromium-browser') if shutil.which(name)), None)
    if not browser:
        raise CheckoutBrowserError('Chromium is not installed. Install chromium or pay using the QR code.')
    env = os.environ.copy()
    runtime = f'/run/user/{os.getuid()}'
    if not env.get('DISPLAY') and os.path.exists(runtime + '/wayland-0'):
        env.setdefault('XDG_RUNTIME_DIR', runtime)
        env.setdefault('WAYLAND_DISPLAY', 'wayland-0')
    # Open Stripe-hosted checkout in its own app window (on the Pi, not a mobile-only QR).
    # Do not use --no-sandbox or disable browser security.
    return subprocess.Popen([browser, '--app=' + url, '--start-maximized', '--no-first-run',
                             '--no-default-browser-check', '--guest', '--disable-extensions'], env=env,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
