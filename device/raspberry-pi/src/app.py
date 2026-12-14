#!/usr/bin/env python3
"""PERFUMIA native 7-inch kiosk · connected to the same live backend as the website.

Uses live inventory, the website's preference flow, real recommendations,
and (only after an explicit tap) guest KIOSK order creation. No pump/motor calls.
"""
from __future__ import annotations

import argparse
import faulthandler
import traceback
import math
import re
import sys
import signal
import time
import os
import urllib.request
from pathlib import Path
from typing import Callable

try:
    from PyQt5.QtCore import Qt, QThread, pyqtSignal, QRectF, QPointF, QTimer
    from PyQt5.QtGui import (
        QColor, QConicalGradient, QFont, QFontMetrics, QImage, QLinearGradient,
        QPainter, QPainterPath, QPen, QPixmap, QRadialGradient,
    )
    from PyQt5.QtWidgets import QApplication, QWidget
except ImportError as exc:
    sys.exit("PyQt5 is missing. Run: sudo apt install python3-pyqt5 qtwayland5\n" + str(exc))

from api_client import ApiError, catalog_snapshot, create_order, recommend, upload_voice, create_kiosk_checkout, track_order, suggest_gift_message
from voice_capture import make_voice_recorder
import i18n
from checkout_browser import open_on_kiosk, CheckoutBrowserError
from api_client import get_arabic_description, stored_arabic_description

ROOT = Path(__file__).resolve().parent
INK = QColor("#482b2c")
MUTED = QColor("#806b6b")
ROSE = QColor("#b96679")
DARK_ROSE = QColor("#773949")
GOLD = QColor("#b18c6a")
SERIF = "Liberation Serif"
SANS = "DejaVu Sans"

OCCASIONS = [
    ("Birthday", "Birthday", "A day worth celebrating", "✧"),
    ("Anniversary", "Anniversary", "A meaningful moment", "♡"),
    ("Thank you", "Thank you", "A thoughtful gesture", "✦"),
    ("Just because", "Just because", "A lovely surprise", "❋"),
]
PERSONALITIES = [
    ("calm", "Calm & gentle", "Thoughtful, peaceful, kind", "❀"),
    ("confident", "Bold & confident", "Adventurous, self-assured", "✦"),
    ("elegant", "Elegant & sophisticated", "Refined, graceful", "◇"),
    ("cheerful", "Cheerful & energetic", "Bright, playful, lively", "☼"),
]
STYLES = [
    ("classic", "Classic & timeless", "Polished, traditional style", "✧"),
    ("minimal", "Simple & minimal", "Understated, effortless style", "○"),
    ("modern", "Modern & trendy", "Fresh, contemporary style", "◈"),
    ("expressive", "Creative & expressive", "Distinctive, playful style", "✽"),
]
# Exactly the 3 × 10 cells of emoji-sprites.png; the system font can be missing
# these glyphs, so render real sprite images in both keyboard and message preview.
EMOJI_GRID = (
    ("💗", "💕", "❤️", "🌸", "💐", "🌷", "✨", "🎁", "🥰", "😊"),
    ("🎉", "🎂", "💝", "🎀", "🌹", "💖", "🤍", "💜", "😍", "🦋"),
    ("🌟", "💌", "💫", "😘", "🌼", "🌺", "♥", "☀", "⭐", "🫶"),
)
EMOJI_COORDS = {glyph: (row, col) for row, items in enumerate(EMOJI_GRID) for col, glyph in enumerate(items)}

STAGES = {
    "catalog": ("PERFUME COLLECTION", "Discover the", "fragrance edit.", "Explore every active fragrance, including those awaiting restock."),
    "recipient": ("01 / THE PERSON", "Every story", "begins with someone.", "Who are we choosing this beautiful scent for?"),
    "occasion": ("02 / THE MOMENT", "Celebrate the", "little things.", "What makes this gift special? You can skip."),
    "budget": ("03 / YOUR BUDGET", "A beautiful choice,", "at your price.", "Set the maximum fragrance price in dollars."),
    "taste": ("04 / THEIR TASTE", "Know their scent", "or explore it?", "Choose the path that feels right."),
    "families": ("05 / SCENT FAMILIES", "Follow their", "fragrance world.", "Choose any families you know they enjoy."),
    "notes": ("06 / THE DETAILS", "It's all in", "the notes.", "Choose any real notes from our collection."),
    "personality": ("05 / THEIR ESSENCE", "Capture their", "personality.", "A gentle clue, not an assumed scent preference."),
    "style": ("06 / PERSONAL STYLE", "Their signature", "sense of style.", "One more thoughtful clue about them."),
    "details": ("07 / FINISHING TOUCH", "The most personal", "details matter.", "Any final details you'd love us to know?"),
    "results": ("08 / YOUR EDIT", "Curated with", "care, just for you.", "Real recommendations from our available collection."),
    "checkout": ("09 / YOUR DETAILS", "The finishing", "touches.", "Leave your contact details for your gift request."),
    "message": ("10 / YOUR MESSAGE", "Make it", "personal.", "Record your voice, listen, and save it with your order."),
    "catalog_detail": ("PERFUME DETAILS", "The fragrance", "story.", "Full description from our PERFUMIA collection."),
    "payment": ("PAYMENT", "Secure Stripe", "checkout.", "Scan the QR using your phone to pay securely."),
    "success": ("11 / A NEW STORY", "Your gift story", "beautifully begins.", "Your request has been securely registered."),
}


class Worker(QThread):
    succeeded = pyqtSignal(object)
    failed = pyqtSignal(str)

    def __init__(self, fn: Callable, *args):
        super().__init__()
        self.fn = fn
        self.args = args

    def run(self):
        try:
            self.succeeded.emit(self.fn(*self.args))
        except (ApiError, ValueError) as exc:
            self.failed.emit(str(exc))
        except Exception:
            self.failed.emit("An unexpected error occurred. Please try again.")


def download_image(url: str) -> bytes | None:
    """For public catalog image URLs only; never load private network addresses."""
    if not isinstance(url, str) or not url.startswith("https://") or len(url) > 2048:
        return None
    from urllib.parse import urlsplit
    from ipaddress import ip_address
    from socket import getaddrinfo
    try:
        host = urlsplit(url).hostname or ""
        if not host or host.lower() in ("localhost",) or host.endswith(".local"):
            return None
        for entry in getaddrinfo(host, 443):
            addr = ip_address(entry[4][0])
            if not addr.is_global:
                return None
        req = urllib.request.Request(url, headers={"User-Agent": "PERFUMIA-Kiosk/2.0"})
        # Block redirects so an untrusted catalog image cannot redirect to LAN addresses.
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, req, fp, code, msg, headers, newurl):
                return None
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=8) as res:
            if urlsplit(res.geturl()).scheme != "https":
                return None
            if res.headers.get("Content-Type", "").split(";")[0].strip() not in ("image/jpeg", "image/png", "image/webp"):
                return None
            blob = res.read(8 * 1024 * 1024 + 1)
            return blob if len(blob) <= 8 * 1024 * 1024 else None
    except Exception:
        return None

def decode_catalog_photo(blob: bytes) -> QImage:
    """Qt WebP plugins vary across Pi OS releases; use Pillow only as a fallback."""
    image = QImage.fromData(blob)
    if not image.isNull():
        return image
    try:
        from PIL import Image
        from io import BytesIO
        with Image.open(BytesIO(blob)) as pil:
            pil.thumbnail((1100, 1100))
            output = BytesIO()
            pil.convert("RGBA").save(output, format="PNG")
            return QImage.fromData(output.getvalue())
    except (ImportError, OSError, ValueError):
        return QImage()


def eased_out_cubic(x: float) -> float:
    return 1 - (1 - max(0, min(1, x))) ** 3


def rgba(hex_value: str, alpha: int) -> QColor:
    value = QColor(hex_value)
    value.setAlpha(max(0, min(255, alpha)))
    return value


AR_UI = "Noto Sans Arabic"
AR_DISPLAY = "Noto Naskh Arabic"


def font(pixel_size: int, family: str = SANS, bold: bool = False, tracking: float = 0) -> QFont:
    """Never force Latin lettering into an Arabic font; Qt shapes Arabic itself."""
    f = QFont(family)
    f.setPixelSize(max(10, int(pixel_size)))
    f.setBold(bold)
    if tracking and not family.startswith("Noto"):
        f.setLetterSpacing(QFont.AbsoluteSpacing, tracking)
    return f


def text(p: QPainter, x: float, y: float, w: float, h: float, value: str,
         size: int, color: QColor = INK, *, serif: bool = False, bold: bool = False,
         align=Qt.AlignLeft | Qt.AlignVCenter, tracking: float = 0) -> None:
    value = i18n.paint_text(value)
    arabic = i18n.has_arabic(value)
    p.setPen(color)
    chosen_family = (AR_DISPLAY if serif else AR_UI) if arabic else (SERIF if serif else SANS)
    chosen_size = min(size, 41) if arabic and serif else size
    chosen_font = font(chosen_size, chosen_family, bold, 0 if arabic else tracking)
    # Keep the *full* Arabic heading inside its rectangle. No cut words or ellipsis.
    if arabic:
        while chosen_size > 15 and QFontMetrics(chosen_font).horizontalAdvance(value) > w - 22:
            chosen_size -= 1
            chosen_font = font(chosen_size, chosen_family, bold)
        if (int(align) & int(Qt.AlignHorizontal_Mask)) == int(Qt.AlignLeft):
            align = (int(align) & ~int(Qt.AlignHorizontal_Mask)) | int(Qt.AlignRight)
    p.setFont(chosen_font)
    draw_flags = int(align) | (int(getattr(Qt, "TextForceRightToLeft", 0)) if arabic else 0)
    p.drawText(QRectF(x, y, w, h), draw_flags, value)


def rounded(p: QPainter, r: QRectF, radius: float, fill, stroke=None, stroke_width=1) -> None:
    p.setBrush(fill)
    p.setPen(QPen(stroke, stroke_width) if stroke is not None else Qt.NoPen)
    p.drawRoundedRect(r, radius, radius)


def ellipse(p: QPainter, x: float, y: float, w: float, h: float, fill) -> None:
    p.setPen(Qt.NoPen)
    p.setBrush(fill)
    p.drawEllipse(QRectF(x, y, w, h))




class Atelier(QWidget):
    def background(self, p: QPainter, t: float) -> None:
        wash = QLinearGradient(0, 0, 1000, 600)
        wash.setColorAt(0, QColor("#fffaf5"))
        wash.setColorAt(.6, QColor("#faf0eb"))
        wash.setColorAt(1, QColor("#f8e5e3"))
        p.fillRect(QRectF(0, 0, 1000, 600), wash)

    def photo_cover(self, p: QPainter, image: QPixmap, rect: QRectF, *, focus_x=.5, focus_y=.5) -> None:
        if image.isNull():
            return
        sw, sh = image.width(), image.height()
        ratio = max(rect.width() / sw, rect.height() / sh)
        srcw = rect.width() / ratio
        srch = rect.height() / ratio
        left = max(0, min(sw - srcw, (sw - srcw) * focus_x))
        top = max(0, min(sh - srch, (sh - srch) * focus_y))
        p.drawPixmap(rect, image, QRectF(left, top, srcw, srch))

    def draw_brand(self, p: QPainter, x: float, y: float, *, pale=False) -> None:
        """Match the real website logo: five-petal mark, gold wordmark, same tagline."""
        ink = QColor("#fff8ef") if pale else QColor("#aa744a")
        muted = QColor("#f7e3d8") if pale else QColor("#a1867e")
        self.lotus(p, x + 27, y + 27, 61, pale=pale)
        text(p, x + 65, y + 1, 256, 42, "PERFUMIA", 29, ink,
             serif=True, tracking=2.6)
        text(p, x + 67, y + 40, 275, 17, "THOUGHTFULLY YOURS", 9,
             muted, bold=True, tracking=2.2)

    def draw_brand_compact(self, p: QPainter, x: float, y: float) -> None:
        """Compact website-matched logo occupying exactly 250 x 53 pixels.

        Used on the landing screens alongside a separate 126px language button,
        never placed inside the button's hitbox.
        """
        ink = QColor("#8f603c")
        muted = QColor("#9b8178")
        self.lotus(p, x + 24, y + 24, 47)
        text(p, x + 54, y + 1, 190, 33, "PERFUMIA", 23, ink,
             serif=True, tracking=1.1)
        text(p, x + 55, y + 35, 190, 15, "THOUGHTFULLY YOURS", 8,
             muted, bold=True, tracking=1.1)

    def lotus(self, p: QPainter, x: float, y: float, size: float, *, pale=False) -> None:
        """Exact five-petal lotus geometry from the website's BrandMark.tsx (80x68 viewBox)."""
        p.save()
        p.translate(x - size / 2, y - size / 2)
        p.scale(size / 80, size / 80)
        p.translate(0, 6)
        p.setBrush(Qt.NoBrush)
        p.setPen(QPen(QColor("#f6d9bf") if pale else QColor("#ac7b42"), 2.2, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin))
        petals = [
            ((40, 59), [(26, 43, 30, 22, 40, 6), (50, 22, 54, 43, 40, 59)]),
            ((40, 59), [(24, 51, 19, 35, 23, 18), (35, 24, 40, 41, 40, 59)]),
            ((40, 59), [(56, 51, 61, 35, 57, 18), (45, 24, 37, 41, 40, 59)]),
            ((40, 60), [(20, 60, 9, 48, 7, 32), (24, 33, 37, 43, 40, 60)]),
            ((40, 60), [(60, 60, 71, 48, 73, 32), (56, 33, 43, 43, 40, 60)]),
        ]
        for start, curves in petals:
            path = QPainterPath(QPointF(*start))
            for c in curves:
                path.cubicTo(*[QPointF(c[i], c[i+1]) for i in (0, 2, 4)])
            path.closeSubpath()
            p.drawPath(path)
        p.restore()

    def petal(self, p: QPainter, x: float, y: float, size: float, rotation: float, opacity: float = .6) -> None:
        p.save()
        p.setOpacity(max(0, min(1, opacity)))
        p.translate(x, y)
        p.rotate(rotation)
        path = QPainterPath(QPointF(0, 0))
        path.cubicTo(QPointF(size * .95, -size * .7), QPointF(size * 1.25, -size * .05), QPointF(size * 1.05, size * .85))
        path.cubicTo(QPointF(size * .32, size * .62), QPointF(-size * .18, size * .35), QPointF(0, 0))
        fill = QLinearGradient(0, -size, size * 1.2, size)
        fill.setColorAt(0, rgba("#fff5f3", 220))
        fill.setColorAt(.55, rgba("#f6b6be", 210))
        fill.setColorAt(1, rgba("#e1939e", 180))
        p.fillPath(path, fill)
        p.setPen(QPen(rgba("#ffffff", 120), .8))
        p.drawPath(path)
        p.restore()


    def header(self, p: QPainter, right: str) -> None:
        self.draw_brand(p, 45, 20)
        text(p, 703, 51, 236, 24, right, 10, MUTED,
             align=Qt.AlignRight | Qt.AlignVCenter, tracking=1.2)

    def footer(self, p: QPainter):
        # No generic web navigation or redundant footer on a 7-inch kiosk.
        return

    def draw_bottle(self, p: QPainter, cx: float, cy: float, size: float,
                    angle: float, opacity: float = 1.0) -> None:
        p.save()
        p.setOpacity(max(0, min(1, opacity)))
        # soft floor shadow and halo remain under bottle during the camera move
        halo = QRadialGradient(QPointF(cx, cy + 110 * size), 190 * size)
        halo.setColorAt(0, rgba("#d39c95", 81))
        halo.setColorAt(1, rgba("#d39c95", 0))
        ellipse(p, cx - 200 * size, cy - 110 * size, 400 * size, 400 * size, halo)
        ellipse(p, cx - 119 * size, cy + 151 * size, 238 * size, 20 * size,
                rgba("#6c3c45", 28))
        p.translate(cx, cy)
        p.scale(size, size)
        radians = math.radians(angle)
        depth = math.cos(radians)
        face = max(.13, abs(depth))
        # stylized perspective: the bottle turns around its vertical axis
        p.scale(.26 + .74 * face, 1)
        p.rotate(math.sin(radians) * 4)
        # glass body / rear silhouette
        outer = QPainterPath()
        outer.addRoundedRect(QRectF(-113, -94, 226, 268), 24, 24)
        glass = QLinearGradient(-112, -25, 125, 130)
        if depth >= 0:
            stops = ((0, "#fffdf8"), (.10, "#ecd0c9"), (.29, "#e6b1ab"),
                     (.49, "#fff0df"), (.69, "#c77a79"), (.91, "#efc3b5"), (1, "#b36c71"))
        else:
            stops = ((0, "#c08e8a"), (.24, "#f4d0c4"), (.48, "#d89c93"),
                     (.72, "#ecd0c3"), (1, "#bd827b"))
        for pos, color in stops:
            glass.setColorAt(pos, QColor(color))
        rounded(p, QRectF(-113, -94, 226, 268), 24, glass,
                rgba("#fffefd", 218), 2.4)
        # transparent raised rim and back-lit highlight
        rounded(p, QRectF(-101, -82, 202, 244), 17, rgba("#fff6ee", 18),
                rgba("#fff7ed", 100), 1.5)
        edge = QLinearGradient(-90, -90, -50, 160)
        edge.setColorAt(0, rgba("#ffffff", 175))
        edge.setColorAt(1, rgba("#ffffff", 7))
        rounded(p, QRectF(-95, -77, 18, 219), 8, edge)
        rounded(p, QRectF(83, -77, 9, 223), 4, rgba("#fff9f5", 70))
        # perfume level inside glass (bottom blush)
        liquid = QLinearGradient(0, 55, 0, 174)
        liquid.setColorAt(0, rgba("#da9d9a", 21))
        liquid.setColorAt(1, rgba("#a86469", 91))
        rounded(p, QRectF(-97, 58, 194, 100), 15, liquid)
        # base bevel
        rounded(p, QRectF(-99, 151, 198, 11), 6, rgba("#9f5b62", 32))
        # atomizer neck, inner nozzle and gold collar
        neck = QLinearGradient(-42, 0, 45, 0)
        neck.setColorAt(0, QColor("#c4a37d"))
        neck.setColorAt(.28, QColor("#f1e4bd"))
        neck.setColorAt(.7, QColor("#c79b67"))
        neck.setColorAt(1, QColor("#9b7554"))
        rounded(p, QRectF(-39, -118, 78, 37), 5, neck, rgba("#8b6c48", 80))
        rounded(p, QRectF(-46, -106, 92, 13), 3, QColor("#dab88a"))
        # substantial gold sculpted top
        cap = QLinearGradient(-63, -174, 63, -174)
        cap.setColorAt(0, QColor("#8f7353"))
        cap.setColorAt(.13, QColor("#d8b486"))
        cap.setColorAt(.32, QColor("#fff2d0"))
        cap.setColorAt(.69, QColor("#cda56d"))
        cap.setColorAt(.91, QColor("#8b674f"))
        cap.setColorAt(1, QColor("#b9986e"))
        rounded(p, QRectF(-64, -185, 128, 76), 10, cap, rgba("#f9e5bf", 168), 2)
        rounded(p, QRectF(-59, -180, 117, 7), 3, rgba("#fff8df", 113))
        p.setPen(QPen(rgba("#7e5a40", 70), 1))
        p.drawLine(-52, -116, 53, -116)
        if depth >= 0 and face > .3:
            # stationary label is compressed along with bottle face to sell the 3D turn
            label_grad = QLinearGradient(-75, -23, 75, 84)
            label_grad.setColorAt(0, QColor("#fff9f2"))
            label_grad.setColorAt(1, QColor("#f2e9e0"))
            rounded(p, QRectF(-75, -18, 150, 115), 4, label_grad,
                    rgba("#a98973", 100), .9)
            p.setPen(QPen(rgba("#bd976d", 136), .75))
            p.drawRect(QRectF(-67, -10, 134, 99))
            text(p, -66, -2, 132, 27, "PERFUMIA", 16, QColor("#856048"),
                 serif=True, align=Qt.AlignCenter, tracking=1.9)
            p.setPen(QPen(QColor("#cba887"), .75))
            p.drawLine(-17, 31, 17, 31)
            text(p, -65, 34, 130, 20, "THE SIGNATURE", 8, QColor("#9c7770"),
                 align=Qt.AlignCenter, tracking=1.1)
            text(p, -66, 62, 132, 16, "EAU DE PARFUM", 7, QColor("#9b7b71"),
                 align=Qt.AlignCenter, tracking=1.35)
        p.restore()

    def __init__(self, windowed: bool = False):
        super().__init__()
        self.setWindowTitle("PERFUMIA · The Scent Atelier")
        self.setMinimumSize(800, 480)
        self.resize(1024, 600)
        self.setMouseTracking(True)
        if not windowed:
            self.setWindowFlags(Qt.Window | Qt.FramelessWindowHint)
        self.hero_photo = QPixmap(str(ROOT / "kiosk-hero.jpg"))
        self.journey_photo = QPixmap(str(ROOT / "kiosk-journey.jpg"))
        self.emoji_sprite = QPixmap(str(ROOT / "emoji-sprites.png"))
        self._checkout_browser = None
        self.arabic_descriptions: dict[str, str] = {}
        self.translation_pending: set[str] = set()
        self.translation_errors: set[str] = set()
        self.stage = "welcome"
        self.catalog_return_stage = "welcome"
        self.catalog_detail_id = ""
        self.catalog_saved_scroll = 0.0
        self._paint_failure = ""
        self.since = time.monotonic()
        self.last_activity = time.monotonic()
        self.hitboxes: list[tuple[QRectF, str]] = []
        self.hover = ""
        self.busy = False
        self.worker: Worker | None = None
        self.image_workers: list[Worker] = []
        self.api_workers: list[Worker] = []
        self.images: dict[str, QPixmap] = {}
        self.image_pending: set[str] = set()
        self.catalog: list[dict] = []  # all public ACTIVE perfume records
        self.available_catalog: list[dict] = []  # stock-eligible ONLY
        self.catalog_meta: dict = {"total": 0, "active": 0, "available": 0, "unavailable": 0}
        self.catalog_state = "loading"
        self.catalog_error = ""
        self.catalog_workers: list[Worker] = []
        self.error = ""
        self.notice = ""
        self.notice_until = 0.0
        self.editor: str | None = None
        self.original_edit_value = ""
        self.language = "en"
        self.keyboard_lang = "en"
        self.keyboard_cursor = 0
        self.keyboard_symbols = False
        self.keyboard_emoji = False
        self.shift = False
        self.options_page = 0
        self.scroll_offset = 0.0
        self._scroll_touch_origin: QPointF | None = None
        self._scroll_touch_y = 0.0
        self._scroll_touch_dragged = False
        self.setAttribute(Qt.WA_AcceptTouchEvents, True)
        self.result: dict | None = None
        self.order: dict | None = None
        self.checkout_url = ""
        self.checkout_status = ""
        self.voice_upload_state = ""
        self._voice_record_generation = 0  # Invalidates stale 9-second auto-stop callbacks
        self.recorder = make_voice_recorder()
        self.order_status = "PENDING_PAYMENT"
        self.hardware_status = "WAITING"
        self.tracking_busy = False
        self.checkout_error = ""
        self.message_suggestion_source = "TEMPLATE"
        self.message_suggestion_status = "idle"
        self.message_suggestion_text = ""
        self.message_was_customized = False
        self._last_poll = 0.0
        self.selected_id = ""
        self.reset_values()
        self.frame = QTimer(self)
        self.frame.setInterval(40)
        self.frame.timeout.connect(self.tick)
        self.frame.start()
        self.fetch_catalog()

    def default_gift_message(self) -> str:
        occasion = self.values.get("occasion", "")
        recipient = self.values.get("name", "").strip() or ("عزيزتي" if self.language == "ar" else "you")
        ar = {
            "Birthday": f"كل عام وأنتِ أجمل حكاية. أتمنى لكِ عامًا مليئًا بالفرح يا {recipient} 💗",
            "Anniversary": f"بعض الذكريات تبقى عطرًا في القلب. شكرًا لكل لحظة جميلة يا {recipient} 🌸",
            "Thank you": f"شكرًا لأنكِ تضيفين للجمال معنى آخر يا {recipient} 💐",
            "Just because": f"لا أحتاج مناسبة لأذكّركِ كم أنتِ مميزة يا {recipient} ✨",
        }
        en = {
            "Birthday": f"Wishing you a beautiful birthday and a year full of joy, {recipient}! 💗",
            "Anniversary": f"For every beautiful memory and every moment still to come, {recipient}. 🌸",
            "Thank you": f"Thank you for making life brighter, {recipient}. 💐",
            "Just because": f"A little something to remind you how special you are, {recipient}. ✨",
        }
        return (ar if self.language == "ar" else en).get(occasion, f"إليكِ هدية صغيرة بكل المحبة يا {recipient} 💗" if self.language == "ar" else f"A little gift chosen with love for you, {recipient}. 💗")

    def reset_values(self):
        self._voice_record_generation += 1
        self.values = {"name": "", "age": "", "occasion": "", "taste": "",
                       "personality": "", "style": "", "dislikes": "", "other": "",
                       "email": "", "phone": "", "message": "", "message_type": "TEXT"}
        self.budget = 90  # Matches the website's budget starting value.
        self.families: list[str] = []
        self.notes: list[str] = []
        self.result = None
        self.order = None
        self.checkout_url = ""
        self.checkout_status = ""
        self.voice_upload_state = ""
        self.message_suggestion_source = "TEMPLATE"
        self.message_suggestion_status = "idle"
        self.message_suggestion_text = ""
        self.message_was_customized = False
        self.order_status = "PENDING_PAYMENT"
        self.hardware_status = "WAITING"
        self.tracking_busy = False
        self._last_poll = 0.0
        self.recorder.discard()
        self.selected_id = ""
        self.images.clear()

    def flow(self) -> list[str]:
        base = ["recipient", "occasion", "budget", "taste"]
        if self.values["taste"] == "know":
            base += ["families", "notes"]
        elif self.values["taste"] == "discover":
            base += ["personality", "style"]
        return base + ["details", "results", "checkout", "message", "payment", "success"]

    def move(self, page: str):
        if page == "message" and not self.values.get("message", "").strip():
            preview = self.default_gift_message()
            self.values["message"] = preview
            self.message_suggestion_text = preview
            self.message_suggestion_source = "TEMPLATE"
            self.message_suggestion_status = "waiting"
            self.message_was_customized = False
            self.values["message_type"] = "TEXT"
        self.stage = page
        self.error = ""
        self.options_page = 0
        self.scroll_offset = 0.0
        self._scroll_touch_origin = None
        self.since = time.monotonic()
        if page == "message" and self.message_suggestion_status == "waiting":
            QTimer.singleShot(0, self.request_ai_gift_message)
        self.update()

    def request_ai_gift_message(self):
        """Use server-side AI only. Retain the visible template on any failure."""
        if self.busy or self.stage != "message":
            return
        self.message_suggestion_status = "loading"
        values = dict(self.values)
        chosen = next((item.get("perfume", {}) for item in (self.result or {}).get("recommendations", [])
                       if item.get("perfume", {}).get("id") == self.selected_id), {})
        recipient_name = values.get("name", "")
        occasion = values.get("occasion", "")
        language = self.language
        def call():
            return suggest_gift_message(recipient_name=recipient_name, occasion=occasion,
                language=language, recipient_age=values.get("age", ""), personality=values.get("personality", ""),
                personal_style=values.get("style", ""), details=values.get("other", ""),
                families=list(self.families), notes=list(self.notes),
                selected_perfume=str(chosen.get("name") or ""))
        def loaded(response):
            message = str(response.get("message") or "").strip()
            self.message_suggestion_text = message
            self.message_suggestion_source = str(response.get("source") or "TEMPLATE")
            self.message_suggestion_status = "ready"
            if not self.message_was_customized:
                self.values["message"] = message
        self.start_task(call, (), loaded)

    def toast(self, value: str):
        self.notice, self.notice_until = value, time.monotonic() + 3.4

    def start_task(self, function: Callable, args: tuple, callback: Callable):
        if self.busy:
            return
        self.busy = True
        self.error = ""
        worker = Worker(function, *args)
        self.worker = worker
        self.api_workers.append(worker)
        worker.finished.connect(lambda w=worker: self.api_workers.remove(w) if w in self.api_workers else None)

        def succeeded(value):
            self.busy = False
            callback(value)
            self.update()

        def failed(message):
            self.busy = False
            if self.stage == "message" and self.message_suggestion_status == "loading":
                self.message_suggestion_status = "fallback"
            self.error = str(message)[:250]
            if self.stage == "welcome":
                self.catalog_state = "error"
            self.update()

        worker.succeeded.connect(succeeded)
        worker.failed.connect(failed)
        worker.start()

    def fetch_catalog(self):
        """Background catalog sync must never disable the START GIFT button."""
        if self.catalog_state == "loading" and self.catalog_workers:
            return
        self.catalog_state = "loading"
        self.catalog_error = ""
        worker = Worker(catalog_snapshot)
        self.catalog_workers.append(worker)

        def loaded(snapshot):
            self.catalog = snapshot["allPerfumes"]
            self.available_catalog = snapshot["perfumes"]
            # Cache only the up-to-date Arabic copy persisted in Supabase.
            # Rebuild on refresh so an admin edit invalidates old descriptions.
            self.arabic_descriptions = {
                str(p.get("id")): stored_arabic_description(p)
                for p in self.catalog
                if p.get("id") and stored_arabic_description(p)
            }
            self.translation_errors.clear()
            self.catalog_meta = snapshot
            self.catalog_state = "ready"
            if self.stage == "catalog":
                self.load_catalog_images()
            self.update()

        def failed(message):
            self.catalog_state = "error"
            self.catalog_error = str(message)[:230]
            # Do not silently show a stale collection as if it were live.
            self.catalog = []
            self.available_catalog = []
            self.catalog_meta = {"total": 0, "active": 0, "available": 0, "unavailable": 0}
            self.update()

        worker.succeeded.connect(loaded)
        worker.failed.connect(failed)
        worker.finished.connect(lambda w=worker: self.catalog_workers.remove(w)
                                if w in self.catalog_workers else None)
        worker.start()
        self.update()

    def load_catalog_images(self):
        """Fetch images for the current page from genuine public HTTPS catalog URLs."""
        if self.stage != "catalog":
            return
        first_row = max(0, int(self.scroll_offset // 245) - 1)
        items = self.catalog[first_row*2:min(len(self.catalog), (first_row+4)*2)]
        for perfume in items:
            perfume_id = str(perfume.get("id") or "")
            url = perfume.get("imageUrl")
            if not perfume_id or perfume_id in self.images or perfume_id in self.image_pending or not url:
                continue
            self.image_pending.add(perfume_id)
            worker = Worker(download_image, url)
            self.image_workers.append(worker)
            def received(blob, id_=perfume_id):
                if blob:
                    img = decode_catalog_photo(blob)
                    if not img.isNull():
                        self.images[id_] = QPixmap.fromImage(img)
                self.image_pending.discard(id_)
                self.update()
            def finished(w=worker, id_=perfume_id):
                self.image_pending.discard(id_)
                if w in self.image_workers:
                    self.image_workers.remove(w)
            worker.succeeded.connect(received)
            worker.finished.connect(finished)
            worker.start()

    def family_options(self) -> list[str]:
        seen: list[str] = []
        for item in self.catalog:
            value = item.get("fragranceFamily")
            if isinstance(value, str) and value.strip() and value.strip() not in seen:
                seen.append(value.strip())
        return seen[:12]

    def note_options(self) -> list[str]:
        counts: dict[str, int] = {}
        for item in self.catalog:
            for raw in item.get("notes", []) or []:
                if isinstance(raw, str) and raw.strip():
                    value = raw.strip()
                    counts[value] = counts.get(value, 0) + 1
        return sorted(counts, key=lambda name: (-counts[name], name.lower()))[:18]

    def catalog_empty_message(self, field: str) -> str:
        name = "fragrance families" if field == "families" else "fragrance notes"
        if self.catalog_state == "loading":
            return ("جارٍ تحميل بيانات العطور من السيرفر، ويمكنكم المتابعة بدون اختيار."
                    if self.language == "ar" else
                    f"Loading {name} from Railway. You may continue without selecting.")
        if self.catalog_state == "error":
            return ("تعذّر الاتصال بسيرفر Railway. افحصوا الإنترنت وحاولوا من جديد."
                    if self.language == "ar" else
                    "Cannot reach Railway. Check network access and retry.")
        if not self.catalog:
            return ("لم يُرجع السيرفر أي عطور نشطة. تأكدوا من تفعيل العطور وأن نشر Railway يستخدم قاعدة البيانات الصحيحة."
                    if self.language == "ar" else
                    "Railway returned no active perfumes. Check perfume activation and the deployed database connection.")
        return ("العطور الموجودة ما فيها هذه المعلومات بعد. أضيفوا العائلات العطرية والنوتات من لوحة الأدمن."
                if self.language == "ar" else
                f"The {len(self.catalog)} active perfumes do not have {name}. Add them from admin.")

    def stock_notice(self) -> str:
        total = len(self.catalog)
        available = len(self.available_catalog)
        if self.language == "ar":
            return f"العطور النشطة: {total} · المتوفر: {available} · الترشيح يحتاج مخزونًا"
        return f"Active scents: {total} · In stock: {available} · Matching requires stock"

    def max_budget(self) -> int:
        costs = [float(p.get("price", 0) or 0) for p in self.catalog]
        return max(250, math.ceil(max(costs or [0]) / 25) * 25)

    def send_recommendation(self):
        if self.busy:
            return
        # Do not ask the backend to generate results from unavailable inventory.
        # The user can still explore actual catalog families and notes beforehand.
        if self.catalog_state == "ready" and not self.available_catalog:
            self.result = {"recommendations": []}
            self.selected_id = ""
            self.move("results")
            return
        v = self.values
        def call():
            return recommend(name=v["name"], age=v["age"], occasion=v["occasion"],
                budget=self.budget, taste=v["taste"], families=self.families,
                notes=self.notes, personality=v["personality"], personal_style=v["style"],
                dislikes=v["dislikes"], other=v["other"])
        def loaded(response):
            self.result = response
            recommendations = response.get("recommendations", [])[:3]
            self.selected_id = (recommendations[0].get("perfume", {}).get("id") if recommendations else "") or ""
            self.move("results")
            # Images belong to ACTUAL API perfume records. Gracefully fall back to illustration.
            for item in recommendations:
                perfume = item.get("perfume") or {}
                image_url = perfume.get("imageUrl")
                id_ = perfume.get("id")
                if not image_url or not id_:
                    continue
                worker = Worker(download_image, image_url)
                self.image_workers.append(worker)
                def image_loaded(blob, perfume_id=id_):
                    if blob:
                        img = decode_catalog_photo(blob)
                        if not img.isNull():
                            self.images[perfume_id] = QPixmap.fromImage(img)
                            self.update()
                worker.succeeded.connect(image_loaded)
                worker.finished.connect(lambda w=worker: self.image_workers.remove(w) if w in self.image_workers else None)
                worker.start()
        self.start_task(call, (), loaded)

    def send_order(self):
        if self.recorder.process is not None:
            self.error = "Stop recording before creating the order."
            return
        if not self.result or not self.selected_id:
            self.error = "Select a fragrance first."
            return
        v = self.values
        def call():
            mode = "VOICE" if self.recorder.file else "TEXT"
            v["message_type"] = mode
            return create_order(self.result, self.selected_id, v["email"], v["phone"],
                                mode, v["message"])
        def loaded(response):
            self.order = response
            self.order_status = "PENDING_PAYMENT"
            self.move("payment")
            if self.recorder.file and v["message_type"] == "VOICE":
                self.upload_current_voice()
            else:
                self.start_kiosk_checkout()
        self.start_task(call, (), loaded)

    def start_kiosk_checkout(self):
        if not self.order or not self.result or self.checkout_url or self.busy:
            return
        token = str(self.result.get("guestToken") or "")
        self.checkout_status = "loading"
        def loaded(data):
            self.checkout_url = data["url"]
            self.checkout_status = "ready"
        self.start_task(lambda: create_kiosk_checkout(self.order, token), (), loaded)

    def upload_current_voice(self):
        if not self.order or not self.result or not self.recorder.file or self.busy:
            return
        self.voice_upload_state = "uploading"
        def loaded(_):
            self.voice_upload_state = "ready"
            self.recorder.discard()
            self.start_kiosk_checkout()
        self.start_task(lambda: upload_voice(self.order["id"], self.result["guestToken"], self.recorder.file), (), loaded)

    def refresh_tracking(self):
        if self.tracking_busy or not self.order or not self.order.get("trackingPath"):
            return
        self.tracking_busy = True
        worker = Worker(track_order, self.order["trackingPath"])
        self.api_workers.append(worker)
        def success(info):
            self.order_status = str(info.get("status") or self.order_status)
            hw = info.get("hardware") or {}
            self.hardware_status = str(hw.get("status") or self.hardware_status)
            if self.order_status in ("PAID", "QUEUED", "PROCESSING", "COMPLETED") and self.stage == "payment":
                self.move("success")
            self.update()
        worker.succeeded.connect(success)
        worker.failed.connect(lambda msg: None)  # network hiccup is not a payment failure
        def finished():
            self.tracking_busy = False
            if worker in self.api_workers: self.api_workers.remove(worker)
        worker.finished.connect(finished)
        worker.start()

    def voice_action(self, action: str):
        try:
            if action == "voice_start":
                self.recorder.start()
                self._voice_record_generation += 1
                generation = self._voice_record_generation
                # Only analog-only ISD1820 must auto-stop when its ~9-second
                # physical storage expires. USB / hybrid digital capture never
                # auto-stops: the customer presses STOP RECORDING explicitly.
                max_seconds = getattr(self.recorder, "max_seconds", None)
                if getattr(self.recorder, "local_only", False) and max_seconds:
                    QTimer.singleShot(int(max_seconds * 1000),
                        lambda g=generation: self._auto_stop_voice(g))
            elif action == "voice_stop":
                self._voice_record_generation += 1
                self.recorder.stop()
            elif action == "voice_play":
                self.recorder.play()
            elif action == "voice_delete":
                self._voice_record_generation += 1
                self.recorder.discard()
            self.error = ""
        except (RuntimeError, OSError) as exc:
            self.error = str(exc)[:170]
        self.update()

    def _auto_stop_voice(self, generation: int):
        if (generation == self._voice_record_generation and
                self.recorder.process is not None):
            self.voice_action("voice_stop")

    def choose(self, field: str, value: str):
        if field in ("families", "notes"):
            choices = self.families if field == "families" else self.notes
            if value in choices:
                choices.remove(value)
            elif len(choices) < 20:
                choices.append(value)
            else:
                self.toast("You can select up to 20 options")
        elif field in self.values:
            self.values[field] = "" if self.values[field] == value and field not in ("taste", "message_type") else value
        self.update()

    def back(self):
        if self.stage == "catalog_detail":
            self.move("catalog")
            self.scroll_offset = min(self.catalog_saved_scroll, self._scroll_max())
            self.load_catalog_images()
            return
        if self.stage == "catalog":
            self.move(self.catalog_return_stage)
            return
        if self.stage == "success":
            return
        flow = self.flow()
        if self.stage in flow:
            index = flow.index(self.stage)
            self.move(flow[index - 1] if index else "welcome")

    def next(self):
        v = self.values
        if self.stage == "recipient":
            if not v["name"].strip():
                self.error = "Please enter the recipient's name."
                return
            if v["age"] and (not v["age"].isdigit() or not 1 <= int(v["age"]) <= 120):
                self.error = "Age must be between 1 and 120."
                return
        if self.stage == "taste" and not v["taste"]:
            self.error = "Choose one of the two paths to continue."
            return
        if self.stage == "details":
            self.send_recommendation()
            return
        if self.stage == "checkout":
            if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", v["email"].strip()):
                self.error = "Please enter a valid contact email."
                return
        if self.stage == "message":
            if not v["message"].strip():
                self.error = "Write your message or keep the suggested greeting."
                return
            self.send_order()
            return
        if self.stage == "results" and not self.selected_id:
            self.error = "No perfume selected. Go back to refine your preferences."
            return
        flow = self.flow()
        if self.stage in flow and flow.index(self.stage) + 1 < len(flow):
            self.move(flow[flow.index(self.stage) + 1])

    def click(self, action: str):
        if self.busy:
            return
        self.last_activity = time.monotonic()
        if self.editor:
            self.keyboard_click(action)
            return
        if action == "toggle_language":
            self.language = "ar" if self.language == "en" else "en"
            i18n.LANG = self.language
            if self.stage == "catalog_detail":
                self.load_arabic_description(self.catalog_detail_id)
            if self.stage == "message" and not self.message_was_customized:
                self.message_suggestion_text = self.default_gift_message()
                self.values["message"] = self.message_suggestion_text
                QTimer.singleShot(0, self.request_ai_gift_message)
        elif action == "open_catalog":
            self.catalog_return_stage = self.stage
            self.options_page = 0
            self.move("catalog")
            self.load_catalog_images()
            if self.catalog_state == "error":
                self.fetch_catalog()
        elif action == "begin":
            self.reset_values()
            self.move("recipient")
        elif action in ("voice_start", "voice_stop", "voice_play", "voice_delete"):
            self.voice_action(action)
        elif action == "retry_voice_upload":
            self.upload_current_voice()
        elif action == "start_checkout":
            self.start_kiosk_checkout()
        elif action == "open_stripe_here":
            if not self.checkout_url:
                self.error = "صفحة الدفع غير جاهزة بعد" if self.language == "ar" else "Stripe payment is not ready"
            else:
                try:
                    if self._checkout_browser is None or self._checkout_browser.poll() is not None:
                        self._checkout_browser = open_on_kiosk(self.checkout_url)
                        self.toast("Stripe will open on this screen. Close the browser to return." if self.language == "en" else "سيفتح Stripe على هذه الشاشة. أغلقي المتصفح للعودة")
                except CheckoutBrowserError as exc:
                    self.error = str(exc)
        elif action == "check_payment":
            self.refresh_tracking()
        elif action == "use_suggested":
            self.values["message"] = self.message_suggestion_text or self.default_gift_message()
            self.message_was_customized = False
            self.values["message_type"] = "TEXT"
        elif action == "regenerate_message":
            self.request_ai_gift_message()
        elif action.startswith("catalog_detail:"):
            self.catalog_saved_scroll = self.scroll_offset
            self.catalog_detail_id = action.split(":", 1)[1]
            self.move("catalog_detail")
            self.load_arabic_description(self.catalog_detail_id)
        elif action == "retry_translation":
            if self.catalog_detail_id:
                self.translation_errors.discard(self.catalog_detail_id)
                self.load_arabic_description(self.catalog_detail_id)
        elif action == "catalog_list":
            self.move("catalog")
            self.scroll_offset = min(self.catalog_saved_scroll, self._scroll_max())
            self.load_catalog_images()
        elif action == "retry_catalog":
            self.fetch_catalog()
        elif action == "discover_instead":
            self.values["taste"] = "discover"
            self.move("personality")
        elif action == "adjust_budget":
            self.move("budget")
        elif action == "back":
            if self.stage in ("payment", "success") and self.order:
                self.toast("An order already exists. Continue this payment or start a new experience.")
            else:
                self.back()
        elif action == "next":
            self.next()
        elif action == "home":
            self.editor = None
            self.reset_values()
            self.move("welcome")
        elif action == "retry":
            if self.stage == "welcome":
                self.fetch_catalog()
            elif self.stage == "results":
                self.send_recommendation()
            elif self.stage == "checkout":
                self.send_order()
        elif action == "minus":
            self.budget = max(1, self.budget - 5)
        elif action == "plus":
            self.budget = min(self.max_budget(), self.budget + 5)
        elif action.startswith("budget:"):
            self.budget = int(action.split(":", 1)[1])
        elif action.startswith("pick:"):
            self.selected_id = action.split(":", 1)[1]
        elif action.startswith("edit:"):
            if action == "edit:message":
                self.message_was_customized = True
            self.editor = action.split(":", 1)[1]
            self.original_edit_value = self.values.get(self.editor, "")
            self.keyboard_cursor = len(self.original_edit_value)
            self.keyboard_lang = ("ar" if self.language == "ar" and self.editor in
                                  ("name", "dislikes", "other", "message") else "en")
            self.keyboard_symbols, self.shift, self.keyboard_emoji = False, False, False
        elif action.startswith("choose:"):
            _, field, value = action.split(":", 2)
            self.choose(field, value)
        elif action in ("prev-options", "next-options"):
            # Kept for backwards compatibility with old tests; new screens scroll.
            self.scroll_by(-205 if action == "prev-options" else 205)
        self.update()

    def keyboard_click(self, action: str):
        editor = self.editor
        if not editor:
            return
        if action == "kb:done":
            # Done/Enter closes the keyboard; it never advances the form or exits Qt.
            self.editor = None
            self.setFocus(Qt.OtherFocusReason)
        elif action == "kb:cancel":
            self.values[editor] = self.original_edit_value
            self.editor = None
            self.setFocus(Qt.OtherFocusReason)
        elif action == "kb:back":
            value = self.values[editor]
            cursor = max(0, min(getattr(self, "keyboard_cursor", len(value)), len(value)))
            if cursor:
                self.values[editor] = value[:cursor-1] + value[cursor:]
                self.keyboard_cursor = cursor - 1
        elif action == "kb:left":
            self.keyboard_cursor = max(0, getattr(self, "keyboard_cursor", 0) - 1)
        elif action == "kb:right":
            self.keyboard_cursor = min(len(self.values[editor]), getattr(self, "keyboard_cursor", 0) + 1)
        elif action == "kb:space":
            self.append_key(" ")
        elif action == "kb:clear":
            self.values[editor] = ""
            self.keyboard_cursor = 0
        elif action == "kb:at":
            self.append_key("@")
        elif action == "kb:dot":
            self.append_key(".")
        elif action == "kb:ar_comma":
            self.append_key("،")
        elif action == "kb:ar_question":
            self.append_key("؟")
        elif action == "kb:com":
            for c in ".com":
                self.append_key(c)
        elif action == "kb:lang":
            self.keyboard_lang = "ar" if self.keyboard_lang == "en" else "en"
            self.keyboard_symbols = False
        elif action == "kb:emoji":
            if self.editor == "message":
                self.keyboard_emoji = not self.keyboard_emoji
                self.keyboard_symbols = False
        elif action == "kb:symbols":
            self.keyboard_emoji = False
            self.keyboard_symbols = not self.keyboard_symbols
        elif action == "kb:shift":
            self.shift = not self.shift
        elif action.startswith("kb:key:"):
            value = action[7:]
            self.append_key(value.upper() if self.shift else value)
            self.shift = False
        self.update()

    def append_key(self, character: str):
        if not self.editor:
            return
        limit = {"name": 80, "age": 3, "dislikes": 180, "other": 220,
                 "email": 200, "phone": 30, "message": 1000}.get(self.editor, 80)
        if self.editor == "age" and not character.isdigit():
            return
        if self.editor == "phone" and character not in "+0123456789 -()":
            return
        current = self.values[self.editor]
        if len(current + character) <= limit:
            cursor = max(0, min(getattr(self, "keyboard_cursor", len(current)), len(current)))
            self.values[self.editor] = current[:cursor] + character + current[cursor:]
            self.keyboard_cursor = cursor + len(character)

    def place_keyboard_cursor(self, x: float, rect: QRectF):
        """Place the typing cursor by touch; arrow keys handle long/multiline text."""
        if not self.editor:
            return
        value = self.values[self.editor]
        if not value:
            self.keyboard_cursor = 0
            return
        from PyQt5.QtGui import QFontMetrics
        face = "Noto Sans Arabic" if self.keyboard_lang == "ar" else SANS
        metrics = QFontMetrics(font(19, face))
        right_to_left = self.keyboard_lang == "ar" and self.editor not in ("email", "phone", "age")
        position = max(0, min(rect.width(), (rect.right() - x) if right_to_left else (x - rect.left())))
        self.keyboard_cursor = min(range(len(value) + 1),
            key=lambda i: abs(metrics.horizontalAdvance(value[:i]) - position))

    def tick(self):
        # Surface asynchronous PipeWire errors instead of silently ignoring PLAY.
        check_playback = getattr(self.recorder, "playback_error", None)
        if check_playback:
            playback_error = check_playback()
            if playback_error:
                self.error = playback_error
        if self.stage in ("payment", "success") and self.order and time.monotonic() - self._last_poll > 8:
            self._last_poll = time.monotonic()
            self.refresh_tracking()
        if (not self.busy and self.recorder.process is None and self.stage not in ("welcome", "payment", "success") and time.monotonic() - self.last_activity > 240):
            self.editor = None
            self.reset_values()
            self.move("welcome")
        self.update()

    def _scrolling_stage(self) -> bool:
        return self.stage in ("catalog", "families", "notes", "catalog_detail") and not self.editor and not self.busy

    def _scroll_view(self) -> QRectF:
        # Fixed header / bottom actions are intentionally outside the scroll area.
        return QRectF(411, 239, 552, 264)

    def _scroll_content_height(self) -> float:
        if self.stage == "catalog":
            return math.ceil(len(self.catalog) / 2) * 246 + 9
        if self.stage in ("families", "notes"):
            n = len(self.family_options() if self.stage == "families" else self.note_options())
            return math.ceil(n / 2) * 145 + 10
        if self.stage == "catalog_detail":
            item = next((x for x in self.catalog if str(x.get("id")) == self.catalog_detail_id), None)
            desc = str((item or {}).get("description") or "")
            # The same metrics used by the detail painter determine its scroll range.
            metrics = QFontMetrics(font(13, AR_UI if self.language == "ar" else SANS))
            height = metrics.boundingRect(0, 0, 260, 5000, int(Qt.TextWordWrap),
                                          desc or "No description").height()
            extra_notes = 90.0 if (item or {}).get("notes") else 0.0
            return max(264.0, 146.0 + float(height) + extra_notes + 65.0)
        return 264

    def _scroll_max(self) -> float:
        return max(0.0, self._scroll_content_height() - self._scroll_view().height())

    def scroll_by(self, pixels: float):
        if not self._scrolling_stage():
            return
        self.scroll_offset = max(0.0, min(self._scroll_max(), self.scroll_offset + pixels))
        if self.stage == "catalog":
            self.load_catalog_images()
        self.update()

    def _virtual_point(self, point: QPointF) -> QPointF:
        return QPointF(point.x() * 1000 / max(1, self.width()), point.y() * 600 / max(1, self.height()))

    def _tap_at(self, point: QPointF):
        for rect, action in reversed(self.hitboxes):
            if rect.contains(point):
                if action == "kb:caret" and self.editor:
                    self.place_keyboard_cursor(point.x(), rect)
                    self.update()
                    return
                if action.startswith("edit:"):
                    key = action.split(":", 1)[1]
                    self.original_edit_value = self.values[key]
                self.click(action)
                return

    def _drag_start(self, point: QPointF) -> bool:
        if self._scrolling_stage() and self._scroll_view().contains(point):
            self._scroll_touch_origin = QPointF(point)
            self._scroll_touch_y = point.y()
            self._scroll_touch_dragged = False
            return True
        return False

    def _drag_move(self, point: QPointF):
        if self._scroll_touch_origin is None:
            return
        if abs(point.y() - self._scroll_touch_origin.y()) > 10:
            self._scroll_touch_dragged = True
        if self._scroll_touch_dragged:
            self.scroll_by(self._scroll_touch_y - point.y())
        self._scroll_touch_y = point.y()

    def _drag_end(self, point: QPointF):
        if self._scroll_touch_origin is None:
            return False
        moved = self._scroll_touch_dragged or abs(point.y() - self._scroll_touch_origin.y()) > 12
        self._scroll_touch_origin = None
        self._scroll_touch_dragged = False
        if not moved:
            self._tap_at(point)
        return True

    def event(self, event):
        from PyQt5.QtCore import QEvent
        if event.type() in (QEvent.TouchBegin, QEvent.TouchUpdate, QEvent.TouchEnd):
            points = event.touchPoints()
            if points:
                point = self._virtual_point(points[0].pos())
                if event.type() == QEvent.TouchBegin:
                    self.last_activity = time.monotonic()
                    if not self._drag_start(point):
                        # Explicit touch-enabled widgets do not always receive a
                        # synthesized mouse click. Handle form and keyboard taps too.
                        self._tap_at(point)
                    event.accept()
                    return True
                elif event.type() == QEvent.TouchUpdate:
                    if self._scroll_touch_origin is not None:
                        self._drag_move(point)
                    event.accept()
                    return True
                elif event.type() == QEvent.TouchEnd:
                    if self._scroll_touch_origin is not None:
                        self._drag_end(point)
                    event.accept()
                    return True
        return super().event(event)

    def mousePressEvent(self, event):
        if event.button() != Qt.LeftButton:
            return
        self.last_activity = time.monotonic()
        point = self._virtual_point(event.localPos())
        if self._drag_start(point):
            return
        self._tap_at(point)

    def mouseMoveEvent(self, event):
        point = self._virtual_point(event.localPos())
        if self._scroll_touch_origin is not None:
            self._drag_move(point)
            return
        new_hover = next((action for rect, action in reversed(self.hitboxes) if rect.contains(point)), "")
        if new_hover != self.hover:
            self.hover = new_hover
            self.setCursor(Qt.PointingHandCursor if new_hover else Qt.ArrowCursor)

    def mouseReleaseEvent(self, event):
        if event.button() == Qt.LeftButton:
            self._drag_end(self._virtual_point(event.localPos()))

    def wheelEvent(self, event):
        if self._scrolling_stage() and self._scroll_view().contains(self._virtual_point(event.pos())):
            self.scroll_by(-event.angleDelta().y() * 0.6)
            event.accept()
        else:
            super().wheelEvent(event)

    def keyPressEvent(self, event):
        self.last_activity = time.monotonic()
        key = event.key()
        if self.editor:
            if key in (Qt.Key_Enter, Qt.Key_Return):
                self.keyboard_click("kb:done")
            elif key == Qt.Key_Escape:
                self.keyboard_click("kb:cancel")
            elif key == Qt.Key_Left:
                self.keyboard_click("kb:left")
            elif key == Qt.Key_Right:
                self.keyboard_click("kb:right")
            elif key == Qt.Key_Backspace:
                self.keyboard_click("kb:back")
            elif event.text() and event.text().isprintable():
                self.append_key(event.text())
            event.accept()
            self.update()
            return
        if self._scrolling_stage() and key in (Qt.Key_Up, Qt.Key_Down, Qt.Key_PageUp, Qt.Key_PageDown):
            delta = (-62 if key == Qt.Key_Up else 62 if key == Qt.Key_Down else
                     -225 if key == Qt.Key_PageUp else 225)
            self.scroll_by(delta)
            event.accept()
            return
        # Ignore Enter when the on-screen keyboard is closed. This avoids
        # accidental double advances on touch/hardware input repeat events.
        if key in (Qt.Key_Enter, Qt.Key_Return):
            event.accept()
            return
        if key == Qt.Key_Escape and self.stage != "welcome":
            self.back()
        elif key == Qt.Key_Backspace and self.stage != "welcome":
            self.back()
        event.accept()

    def hit(self, rect: QRectF, action: str, enabled: bool = True):
        if enabled and not self.busy:
            self.hitboxes.append((rect, action))

    def button(self, p: QPainter, rect: QRectF, label: str, action: str,
               *, outline=False, enabled=True, small=False, arrow=False):
        hovered = (self.hover == action) and not self.busy
        if outline:
            fill = QColor("#fffcf9") if not hovered else QColor("#fbeae8")
            fg = QColor("#945360")
            border = QColor("#ddbdba")
        else:
            fill = QLinearGradient(rect.topLeft(), rect.bottomRight())
            fill.setColorAt(0, QColor("#bf7281") if not hovered else QColor("#cb8392"))
            fill.setColorAt(1, QColor("#8f495f") if not hovered else QColor("#9e5369"))
            fg = QColor("#fffaf6")
            border = None
        if not enabled or self.busy:
            fill = QColor("#e2cfd0")
            fg = QColor("#a18b8f")
        rounded(p, rect, 17, fill, border, 1.1)
        if not outline and enabled:
            p.setPen(QPen(rgba("#ffffff", 90), 1))
            p.drawLine(int(rect.x()+17), int(rect.y()+3), int(rect.right()-17), int(rect.y()+3))
        label_text = i18n.tr(label, self.language)
        # Keep the arrow separate from the text so the Unicode BiDi algorithm
        # never moves it to the wrong side of the Arabic label.
        font_size = 12 if small else 15
        if len(label_text) > 18:
            font_size = 11 if small else 13
        if len(label_text) > 24:
            font_size = 10 if small else 12
        text_rect = rect.adjusted(13, 0, -13, 0)
        if arrow:
            text_rect = (rect.adjusted(34, 0, -12, 0) if self.language == "ar"
                         else rect.adjusted(12, 0, -34, 0))
        self.fit_text(p, text_rect, label_text, font_size, fg,
                      bold=True, align=Qt.AlignCenter)
        if arrow:
            arrow_rect = (QRectF(rect.x()+8, rect.y(), 25, rect.height())
                          if self.language == "ar" else
                          QRectF(rect.right()-33, rect.y(), 25, rect.height()))
            self.fit_text(p, arrow_rect, "←" if self.language == "ar" else "→", 15,
                          fg, bold=True, align=Qt.AlignCenter)
        self.hit(rect, action, enabled)


    def fit_text(self, p: QPainter, rect: QRectF, value: str, size=14, color=INK,
                 *, bold=False, align=Qt.AlignLeft | Qt.AlignVCenter):
        value = i18n.paint_text(str(value))
        arabic = i18n.has_arabic(value)
        family = AR_UI if arabic else SANS
        f = font(size, family, bold)
        metrics = QFontMetrics(f)
        if arabic:
            # Shorten the font, not the label, so Arabic UI never ends in "...".
            while size > 10 and metrics.horizontalAdvance(value) > rect.width() - 12:
                size -= 1
                f = font(size, family, bold)
                metrics = QFontMetrics(f)
            if (int(align) & int(Qt.AlignHorizontal_Mask)) == int(Qt.AlignLeft):
                align = (int(align) & ~int(Qt.AlignHorizontal_Mask)) | int(Qt.AlignRight)
        else:
            value = metrics.elidedText(value, Qt.ElideRight, max(1, int(rect.width())-8))
        p.setFont(f)
        p.setPen(color)
        flags = int(align) | (int(getattr(Qt, "TextForceRightToLeft", 0)) if arabic else 0)
        p.drawText(rect, flags, value)

    def multiline(self, p: QPainter, r: QRectF, value: str, size=13, color=MUTED, *, center=False):
        value = i18n.paint_text(str(value))
        arabic = i18n.has_arabic(value)
        p.setFont(font(size, AR_UI if arabic else SANS))
        p.setPen(color)
        # PyQt5 variants can expose TextFlag and Alignment as incompatible enum
        # classes; OR their integer values, never the enum objects themselves.
        flags = int(Qt.TextWordWrap) | int(Qt.AlignTop)
        flags |= int(Qt.AlignHCenter if center else (Qt.AlignRight if arabic else Qt.AlignLeft))
        if arabic:
            flags |= int(getattr(Qt, "TextForceRightToLeft", 0))
        p.drawText(r, flags, value)

    def fit_wrap(self, p: QPainter, rect: QRectF, value: str, size=14, color=INK, *, bold=False,
                 align=Qt.AlignLeft | Qt.AlignTop):
        value = i18n.paint_text(str(value))
        arabic = i18n.has_arabic(value)
        family = AR_UI if arabic else SANS
        if arabic and (int(align) & int(Qt.AlignHorizontal_Mask)) == int(Qt.AlignLeft):
            align = (int(align) & ~int(Qt.AlignHorizontal_Mask)) | int(Qt.AlignRight)
        # Let choices occupy up to two lines, reducing size before cropping.
        flags = int(Qt.TextWordWrap) | int(align)
        if arabic:
            flags |= int(getattr(Qt, "TextForceRightToLeft", 0))
        while size > 10:
            f = font(size, family, bold)
            bounds = QFontMetrics(f).boundingRect(
                0, 0, max(1, int(rect.width())), 900, flags, value
            )
            if bounds.height() <= rect.height() - 2:
                break
            size -= 1
        p.setFont(font(size, family, bold))
        p.setPen(color)
        p.drawText(rect, flags, value)

    def option(self, p: QPainter, rect: QRectF, label: str, hint: str, glyph: str,
               action: str, selected=False):
        """Editorial question tile with rose-gold accents; remains touch friendly."""
        active = selected or self.hover == action
        fill = QLinearGradient(rect.topLeft(), rect.bottomRight())
        fill.setColorAt(0, QColor("#fae3e7") if selected else QColor("#fffdfa"))
        fill.setColorAt(1, QColor("#f6e8e9") if active else QColor("#f9f0ed"))
        rounded(p, rect, 21, fill, QColor("#b86e85") if selected else QColor("#ead4d4"), 1.8 if selected else 1.1)
        x, y = rect.x(), rect.y()
        # A soft illustration and metallic line add depth without narrowing copy.
        mark_x = rect.right()-50 if self.language == "ar" else x+15
        ellipse(p, mark_x, y+15, 37, 37, QColor("#f1d9dd"))
        text(p, mark_x, y+14, 37, 37, glyph, 20, DARK_ROSE, serif=True, align=Qt.AlignCenter)
        p.setPen(QPen(QColor("#ead0ca"), 1))
        p.drawLine(int(x+16), int(rect.bottom()-12), int(rect.right()-16), int(rect.bottom()-12))
        label_x = x+19 if self.language == "ar" else x+61
        label_w = rect.width()-82
        alignment = Qt.AlignRight|Qt.AlignTop if self.language == "ar" else Qt.AlignLeft|Qt.AlignTop
        self.fit_wrap(p, QRectF(label_x,y+15,label_w,45), label, 14, INK, bold=True, align=alignment)
        self.fit_wrap(p, QRectF(label_x,y+59,label_w,rect.height()-73), hint, 10, MUTED, align=alignment)
        chk_x = x+11 if self.language == "ar" else rect.right()-29
        if selected:
            ellipse(p, chk_x, y+11, 19, 19, QColor("#ad6077"))
            self.fit_text(p, QRectF(chk_x,y+10,19,21), "✓", 12, QColor("white"), bold=True, align=Qt.AlignCenter)
        self.hit(rect, action)

    def field(self, p: QPainter, rect: QRectF, label: str, key: str, placeholder: str):
        text(p, rect.x(), rect.y()-25, rect.width(), 22, label, 13, QColor("#8c6664"), bold=True)
        rounded(p, rect, 13, QColor("#fffefd"), QColor("#e6cfc9"), 1)
        value = self.values.get(key, "")
        entry_rect = (rect.adjusted(55, 0, -17, 0) if self.language == "ar"
                      else rect.adjusted(17, 0, -55, 0))
        self.fit_text(p, entry_rect, value or placeholder,
                      15, INK if value else QColor("#a79995"))
        pencil_x = rect.left()+11 if self.language == "ar" else rect.right()-46
        text(p, pencil_x, rect.top(), 35, rect.height(), "✎", 19,
             ROSE, align=Qt.AlignCenter)
        self.hit(rect, "edit:"+key)


    def language_switch(self, p: QPainter, x: float, y: float, *, width: float = 143):
        # Always visible; leave the backend selection values untouched.
        rect = QRectF(x, y, width, 43)
        rounded(p, rect, 20, QColor("#fff8f6"), QColor("#ddb9bd"), 1.2)
        current = "English" if self.language == "ar" else "العربية"
        self.fit_text(p, rect.adjusted(8, 0, -8, 0), current, 12, DARK_ROSE,
                      bold=True, align=Qt.AlignCenter)
        self.hit(rect, "toggle_language")

    def draw_splash(self, p: QPainter, elapsed: float):
        """One task, one strong CTA. Photo cannot obscure the copy on a 1024×600 panel."""
        if self.language == "ar":
            self.draw_splash_ar(p, elapsed)
            return
        # Full right photo: always covers the entire height with safe crop.
        self.photo_cover(p, self.hero_photo, QRectF(470, 0, 530, 600), focus_x=.53, focus_y=.52)
        # The ENTIRE copy surface is an opaque panel, never a translucent patch.
        base = QLinearGradient(0, 0, 476, 600)
        base.setColorAt(0, QColor("#fffaf6"))
        base.setColorAt(.63, QColor("#fdf3ed"))
        base.setColorAt(1, QColor("#f4dfdf"))
        p.fillRect(QRectF(0, 0, 475, 600), base)
        seam = QLinearGradient(465, 0, 547, 0)
        seam.setColorAt(0, QColor("#f9eae5"))
        seam.setColorAt(1, rgba("#f9eae5", 0))
        p.fillRect(QRectF(465, 0, 82, 600), seam)
        # Small editorial details sit on top of the photo, not over the headline.
        p.setPen(QPen(rgba("#bb8981", 95), 1.0))
        p.drawLine(54, 121, 415, 121)
        # Fixed header: PERFUMIA left / Arabic switch right, with a visible gap.
        self.draw_brand_compact(p, 53, 39)
        self.language_switch(p, 332, 43, width=122)
        text(p, 54, 143, 398, 26, "THE GIFT OF A FEELING", 12,
             QColor("#ac6a64"), bold=True, tracking=2.2)
        fade = eased_out_cubic(min(1, elapsed / 1.1))
        p.save()
        p.setOpacity(.40 + .60 * fade)
        text(p, 50, 183, 428, 72, "A scent for", 50,
             QColor("#512d2b"), serif=True)
        text(p, 50, 249, 428, 77, "their story.", 54,
             QColor("#b3616f"), serif=True)
        p.restore()
        self.multiline(p, QRectF(57, 344, 362, 58),
                       "Answer a few thoughtful questions and discover a fragrance made meaningful for someone special.",
                       15, QColor("#775d5b"))
        # The main touch target stays active even if inventory is empty or offline.
        self.button(p, QRectF(54, 422, 358, 59), "START GIFT EXPERIENCE", "begin", arrow=True)
        self.button(p, QRectF(54, 488, 358, 49), "BROWSE THE COLLECTION", "open_catalog", outline=True)
        # Catalog status is informative and independent of the gift flow.
        if self.catalog_state == "loading":
            status = "Checking live perfume collection…"
        elif self.catalog_state == "ready":
            catalog_size, stock = len(self.catalog), len(self.available_catalog)
            if self.language == "ar":
                status = f"العطور المسجّلة: {catalog_size} · المتوفر: {stock}"
            else:
                status = f"Catalog: {catalog_size} · In stock: {stock}"
        else:
            status = "Could not connect to Railway"
        self.fit_text(p, QRectF(57, 549, 325, 27), status, 11, QColor("#856f6c"))
        if self.catalog_state in ("error", "ready") and not self.available_catalog:
            self.button(p, QRectF(348, 550, 83, 31), "RETRY", "retry_catalog", outline=True, small=True)
        # Removed redundant floating PERFUMIA lettering on the gift lid.
        # Keep only the official logo at top-left and the bottle's own branding.

    def draw_splash_ar(self, p: QPainter, elapsed: float):
        """Genuine RTL landing screen: artwork left, copy and actions right."""
        self.photo_cover(p, self.hero_photo, QRectF(0, 0, 510, 600),
                         focus_x=.55, focus_y=.52)
        panel = QLinearGradient(500, 0, 1000, 600)
        panel.setColorAt(0, QColor("#f8eae4"))
        panel.setColorAt(.6, QColor("#fff9f5"))
        panel.setColorAt(1, QColor("#fdf1eb"))
        p.fillRect(QRectF(505, 0, 495, 600), panel)
        seam = QLinearGradient(487, 0, 531, 0)
        seam.setColorAt(0, rgba("#f8eae4", 0))
        seam.setColorAt(1, QColor("#f8eae4"))
        p.fillRect(QRectF(487, 0, 44, 600), seam)
        # Even in RTL, logo stays LEFT and English switch RIGHT (never overlaps).
        self.draw_brand_compact(p, 533, 39)
        self.language_switch(p, 828, 43, width=128)
        p.setPen(QPen(rgba("#bb8981", 93), 1.0))
        p.drawLine(548, 136, 946, 136)
        text(p, 554, 158, 390, 33, "THE GIFT OF A FEELING", 15,
             QColor("#ac6a64"), bold=True, align=Qt.AlignRight | Qt.AlignVCenter)
        fade = eased_out_cubic(min(1, elapsed / 1.1))
        p.save()
        p.setOpacity(.42 + .58 * fade)
        text(p, 548, 208, 398, 80, "A scent for", 43,
             QColor("#512d2b"), serif=True, align=Qt.AlignRight | Qt.AlignVCenter)
        text(p, 548, 283, 398, 80, "their story.", 48,
             QColor("#b3616f"), serif=True, align=Qt.AlignRight | Qt.AlignVCenter)
        p.restore()
        self.multiline(p, QRectF(574, 369, 371, 60),
                       "Answer a few thoughtful questions and discover a fragrance made meaningful for someone special.",
                       15, QColor("#775d5b"))
        self.button(p, QRectF(558, 434, 387, 57),
                    "START GIFT EXPERIENCE", "begin", arrow=True)
        self.button(p, QRectF(558, 496, 387, 45),
                    "BROWSE THE COLLECTION", "open_catalog", outline=True)
        if self.catalog_state == "loading":
            status = "Checking live perfume collection…"
        elif self.catalog_state == "ready":
            status = f"المجموعة تضم {len(self.catalog)} عطور، المتوفر {len(self.available_catalog)}"
        else:
            status = "Collection connection unavailable"
        self.fit_text(p, QRectF(658, 551, 288, 27), status, 11,
                      QColor("#856f6c"), align=Qt.AlignRight | Qt.AlignVCenter)
        if self.catalog_state in ("error", "ready") and not self.available_catalog:
            self.button(p, QRectF(553, 548, 87, 34), "RETRY", "retry_catalog",
                        outline=True, small=True)

    def draw_frame(self, p: QPainter):
        # Left: photo-led editorial artwork. Right: one focused, comfortably spaced touch task.
        self.photo_cover(p, self.journey_photo, QRectF(0, 0, 376, 600), focus_x=.5, focus_y=.51)
        veil = QLinearGradient(0, 0, 0, 600)
        veil.setColorAt(0, rgba("#3b2029", 165))
        veil.setColorAt(.38, rgba("#3b2029", 42))
        veil.setColorAt(.74, rgba("#3b2029", 144))
        veil.setColorAt(1, rgba("#3b2029", 235))
        p.fillRect(QRectF(0, 0, 376, 600), veil)
        self.draw_brand(p, 28, 29, pale=True)
        code, first, second, description = STAGES[self.stage]
        text(p, 38, 430, 299, 26, code, 11, QColor("#ffdcce"), bold=True,
             align=(Qt.AlignRight | Qt.AlignVCenter) if self.language == "ar" else (Qt.AlignLeft | Qt.AlignVCenter), tracking=2.0)
        text(p, 35, 459, 323, 54, first, 27 if self.language == "ar" else 29,
             QColor("#fff6ed"), serif=True, bold=self.language == "ar")
        text(p, 35, 510, 323, 54, second, 27 if self.language == "ar" else 31,
             QColor("#fff6ed"), serif=True, bold=self.language == "ar")
        # Clean right-side content area, no excessive panels or bottom navigation.
        bg = QLinearGradient(376, 0, 1000, 600)
        bg.setColorAt(0, QColor("#fffaf7"))
        bg.setColorAt(1, QColor("#fbefeb"))
        p.fillRect(QRectF(376, 0, 624, 600), bg)
        p.setPen(QPen(QColor("#ead4d0"), 1))
        p.drawLine(410, 102, 964, 102)
        flow = self.flow()
        position = flow.index(self.stage) if self.stage in flow else 0
        progress_label = ("COLLECTION" if self.stage in ("catalog", "catalog_detail") else
                          f"STEP  {position+1:02d}  /  {len(flow):02d}")
        if self.language == "ar":
            self.language_switch(p, 412, 24)
            text(p, 570, 33, 133, 25, progress_label, 10,
                 QColor("#956964"), align=Qt.AlignCenter)
            text(p, 719, 33, 245, 25, "A PERSONAL PERFUME JOURNEY", 10,
                 QColor("#9c706b"), bold=True, align=Qt.AlignRight | Qt.AlignVCenter)
        else:
            text(p, 413, 33, 260, 25, "A PERSONAL PERFUME JOURNEY", 10,
                 QColor("#9c706b"), bold=True, tracking=1.3)
            text(p, 649, 33, 155, 25, progress_label, 10,
                 QColor("#956964"), align=Qt.AlignRight | Qt.AlignVCenter, tracking=1.0)
            self.language_switch(p, 819, 24)
        # Progress line highlights every completed step.
        rounded(p, QRectF(414, 82, 547, 4), 2, QColor("#efdeda"))
        filled = 547 if self.stage in ("catalog", "catalog_detail") else 547 * (position + 1) / len(flow)
        progress_x = 414 + 547 - filled if self.language == "ar" else 414
        rounded(p, QRectF(progress_x, 82, filled, 4), 2, QColor("#b76b79"))
        title = {
            "catalog": "Explore our fragrances",
            "catalog_detail": "A closer look",
            "recipient": "Who is this gift for?", "occasion": "What are we celebrating?",
            "budget": "Choose your budget.", "taste": "Do you know their fragrance taste?",
            "families": "Which scents do they enjoy?", "notes": "Which fragrance notes do they enjoy?",
            "personality": "Describe their personality.", "style": "How would you describe their style?",
            "details": "A little more about them.", "results": "Their fragrance edit.",
            "checkout": "Let's make it yours.", "message": "Make the gift personal.",
            "payment": "Pay securely with Stripe.", "success": "Your order journey."
        }[self.stage]
        text(p, 410, 131, 563, 46, title, 25 if len(title) > 29 else 28,
             QColor("#522d2c"), serif=True)
        helper = {
            "catalog": "Real perfumes from our collection. Stock status is shown on each card.",
            "catalog_detail": "Full perfume story written by our team.",
            "recipient": "Start with a name. Their age is optional.",
            "occasion": "Select a moment, or skip if there's no special occasion.",
            "budget": "A comfortable maximum for the perfume itself.",
            "taste": "Two paths, one beautifully personal gift.",
            "families": "Choose fragrance families they enjoy from our live collection.",
            "notes": "Choose any notes you know they enjoy. Optional.",
            "personality": "Optional · A thoughtful clue, not a known scent preference.",
            "style": "This detail helps us personalize the recommendations.",
            "details": "Optional touches help shape the perfect suggestion.",
            "results": "Up to three real suggestions from the live collection.",
            "checkout": "A contact email is needed to save your order.",
            "message": "Keep the greeting or record a voice note. STOP finishes the recording; it uploads with your order.",
            "payment": "Scan the QR code to pay with Stripe. Card details never touch the kiosk.",
            "success": "Payment and hardware progress are verified by the server."
        }[self.stage]
        self.multiline(p, QRectF(413, 188, 550, 44), helper, 13, MUTED)
        if self.stage not in ("success", "payment", "catalog_detail") :
            x = 825 if self.language == "ar" else 413
            self.button(p, QRectF(x, 519, 138, 53),
                        "BACK", "back", outline=True, small=True)


    def step_button(self, p: QPainter, caption="CONTINUE", enabled=True):
        x = 413 if self.language == "ar" else 702
        self.button(p, QRectF(x, 519, 265, 53), caption.upper(),
                    "next", enabled=enabled, arrow=True)


    def draw_choice_grid(self, p: QPainter, field: str, values):
        for idx, (value, label, hint, glyph) in enumerate(values):
            row, col = divmod(idx, 2)
            if self.language == "ar":
                col = 1 - col
            rect = QRectF(414+col*278, 270+row*112, 264, 102)
            self.option(p, rect, label, hint, glyph, f"choose:{field}:{value}", self.values[field] == value)


    def draw_dynamic_options(self, p: QPainter, field: str, choices: list[str]):
        """Live scent-families/notes in a touch-scrollable editorial gallery."""
        if not choices:
            rounded(p, QRectF(419, 267, 535, 146), 22, QColor("#fffdfb"), QColor("#ead7d4"))
            self.multiline(p, QRectF(441, 287, 488, 107), self.catalog_empty_message(field), 14, INK)
            self.button(p, QRectF(416, 441, 264, 46), "RETRY LIVE CATALOG", "retry_catalog", outline=True, small=True)
            if self.values.get("taste") == "know":
                self.button(p, QRectF(694, 441, 264, 46), "HELP ME DISCOVER", "discover_instead", outline=True, small=True)
            self.step_button(p, "CONTINUE")
            return
        selected = self.families if field == "families" else self.notes
        families_meta = {
            "Fruity Amber": ("✦", "فاكهة دافئة مع العنبر", "Golden fruits · warm amber", "#eed2c1", "#fff2e7"),
            "Fruity Gourmand": ("✿", "حلاوة مرحة وفاكهية", "Playful fruit · sweet comfort", "#f3cbd6", "#fff0f3"),
            "Gourmand": ("♡", "نفحات شهية ودافئة", "Delicious · creamy · cozy", "#e9d2b7", "#fff7e9"),
            "Floral Fruity": ("❀", "زهور ناعمة مع الفاكهة", "Blossoms · juicy brightness", "#f0b9ca", "#fff0f6"),
            "Floral Amber": ("✾", "زهور راقية ودفء عنبري", "Petals · radiant warmth", "#e8c1bc", "#fff2ee"),
        }
        view = self._scroll_view()
        origin = 244
        hit_start = len(self.hitboxes)
        p.save()
        p.setClipRect(view)
        for i, value in enumerate(choices):
            row, col = divmod(i, 2)
            col = (1-col) if self.language == "ar" else col
            r = QRectF(414 + col*281, origin + row*145 - self.scroll_offset, 268, 133)
            if r.bottom() < view.top()-8 or r.top() > view.bottom()+8:
                continue
            chosen = value in selected
            glyph, ar_hint, en_hint, shade, paper = families_meta.get(
                value, ("✧", "نفحات مميزة من مجموعتنا", "Explore this beautiful scent", "#edcdd1", "#fff3f0"))
            if field == "notes":
                glyph, ar_hint, en_hint, shade, paper = ("❋", "من نفحات عطورنا", "From our real perfume notes", "#e2c7d0", "#fff4f2")
            bg = QLinearGradient(r.topLeft(), r.bottomRight())
            bg.setColorAt(0, QColor(paper))
            bg.setColorAt(1, QColor("#fffefd") if not chosen else QColor("#f8e7eb"))
            rounded(p, r, 20, bg, QColor("#b76d86") if chosen else QColor("#edd6d7"), 1.9 if chosen else 1.0)
            # Circular fragrant vignette and a subtle floating petal.
            motif_x = r.right()-79 if self.language == "ar" else r.x()+14
            ellipse(p, motif_x, r.y()+13, 65, 65, QColor(shade))
            text(p, motif_x+3, r.y()+14, 59, 57, glyph, 27, DARK_ROSE, align=Qt.AlignCenter)
            self.petal(p, r.x()+35 if self.language == "ar" else r.right()-30,
                       r.y()+16, 10, -25+i*8, .52)
            start_x = r.x()+14 if self.language == "ar" else r.x()+89
            width = r.width()-103
            align = (Qt.AlignLeft | Qt.AlignVCenter) if self.language != "ar" else (Qt.AlignRight | Qt.AlignVCenter)
            self.fit_text(p, QRectF(start_x, r.y()+19, width, 30), value, 14, INK, bold=True, align=align)
            self.fit_wrap(p, QRectF(start_x, r.y()+49, width, 40),
                          ar_hint if self.language == "ar" else en_hint, 10, MUTED,
                          align=(Qt.AlignRight | Qt.AlignTop) if self.language == "ar" else (Qt.AlignLeft | Qt.AlignTop))
            freq = sum(1 for perfume in self.catalog if
                       (perfume.get("fragranceFamily") == value if field == "families" else value in (perfume.get("notes") or [])))
            badge = (f"{freq} عطور من مجموعتنا" if self.language == "ar" else f"Featured in {freq} perfumes")
            self.fit_text(p, QRectF(r.x()+16, r.y()+101, r.width()-64, 21), badge, 10, ROSE,
                          align=(Qt.AlignRight|Qt.AlignVCenter) if self.language == "ar" else (Qt.AlignLeft|Qt.AlignVCenter))
            mark = QRectF(r.right()-34 if self.language != "ar" else r.x()+13, r.bottom()-36, 24, 24)
            ellipse(p, mark.x(), mark.y(), 24, 24, QColor("#b66b84") if chosen else QColor("#f2dce1"))
            self.fit_text(p, mark, "✓" if chosen else "+", 14,
                          QColor("white") if chosen else DARK_ROSE, bold=True, align=Qt.AlignCenter)
            self.hit(r, f"choose:{field}:{value}")
        p.restore()
        self._clip_scroll_hits(hit_start)
        self.scroll_indication(p)
        counter = (f"المختار: {len(selected)}" if self.language == "ar" else f"Selected: {len(selected)}")
        self.fit_text(p, QRectF(418, 492, 212, 18), counter, 10, MUTED)
        self.step_button(p, "CONTINUE")

    def scroll_indication(self, p: QPainter, label: str = ""):
        view = self._scroll_view()
        total = self._scroll_content_height()
        if total <= view.height() + 1:
            return
        track = QRectF(969, view.y()+3, 4, view.height()-8)
        rounded(p, track, 2, QColor("#edd7d8"))
        thumb_height = max(28, (view.height()/total) * track.height())
        offset = (self.scroll_offset / max(1, self._scroll_max())) * (track.height()-thumb_height)
        rounded(p, QRectF(track.x(), track.y()+offset, track.width(), thumb_height), 2, QColor("#b76a80"))
        if self.scroll_offset <= 8 and self.stage in ("catalog", "catalog_detail"):
            self.fit_text(p, QRectF(706, 490, 245, 19),
                          label or ("اسحبي للأعلى لمشاهدة المزيد" if self.language == "ar" else "Swipe up to explore more  ↑"),
                          10, ROSE, align=Qt.AlignRight | Qt.AlignVCenter)

    def _clip_scroll_hits(self, hit_start: int):
        view = self._scroll_view()
        kept = self.hitboxes[:hit_start]
        for rect, action in self.hitboxes[hit_start:]:
            clipped = rect.intersected(view)
            if clipped.width() > 1 and clipped.height() > 1:
                kept.append((clipped, action))
        self.hitboxes = kept

    def draw_catalog(self, p: QPainter):
        """Touch-scrolling perfume gallery; tapping a tile opens real perfume details."""
        if self.catalog_state == "loading":
            self.multiline(p, QRectF(430, 273, 509, 86),
                           "Loading perfumes from the published PERFUMIA API…", 15, INK)
            return
        if self.catalog_state != "ready" or not self.catalog:
            msg = ("Cannot load perfumes. Check the Railway connection and retry." if self.catalog_state == "error"
                   else "The published API returned no active perfumes. Check the Railway deployment and its database.")
            self.multiline(p, QRectF(430, 275, 519, 96), msg, 14, DARK_ROSE)
            self.button(p, QRectF(646, 441, 310, 48), "RETRY LIVE CATALOG", "retry_catalog", outline=True)
            return
        view = self._scroll_view()
        hit_start = len(self.hitboxes)
        p.save()
        p.setClipRect(view)
        for i, perfume in enumerate(self.catalog):
            row, col = divmod(i, 2)
            col = (1-col) if self.language == "ar" else col
            r = QRectF(414+col*281, 244 + row*246-self.scroll_offset, 268, 234)
            if r.bottom() < view.top() - 10 or r.top() > view.bottom() + 10:
                continue
            rounded(p, r, 20, QColor("#fffdfb"), QColor("#ebd4d3"), 1.2)
            photo = QRectF(r.x()+7, r.y()+7, r.width()-14, 147)
            rounded(p, photo, 15, QColor("#f6e6e3"))
            img = self.images.get(str(perfume.get("id") or ""))
            if img and not img.isNull():
                self.photo_cover(p, img, photo, focus_x=.5, focus_y=.5)
            else:
                self.draw_bottle(p, photo.center().x(), photo.center().y(), .23, 0, .88)
            available = perfume.get("inStock") is True or (perfume.get("inStock") is None and
                str(perfume.get("availableStock") or "0") not in ("0", "0.0"))
            badge = QRectF(r.x()+17, r.y()+16, 108, 25)
            rounded(p, badge, 13, QColor("#eaf6ee") if available else QColor("#fff0f0"))
            self.fit_text(p, badge, "IN STOCK" if available else "OUT OF STOCK", 10,
                          QColor("#477963") if available else DARK_ROSE, bold=True, align=Qt.AlignCenter)
            align = (Qt.AlignRight|Qt.AlignVCenter) if self.language == "ar" else (Qt.AlignLeft|Qt.AlignVCenter)
            self.fit_text(p, QRectF(r.x()+13, r.y()+161, r.width()-26, 23),
                          str(perfume.get("name") or "—"), 15, INK, bold=True, align=align)
            fam = str(perfume.get("fragranceFamily") or "")
            self.fit_text(p, QRectF(r.x()+13, r.y()+186, r.width()-110, 19),
                          fam, 11, MUTED, align=align)
            try: price = f"${float(perfume.get('price')):.2f}"
            except (TypeError, ValueError): price = "—"
            self.fit_text(p, QRectF(r.right()-100, r.y()+185, 87, 21),
                          price, 13, DARK_ROSE, bold=True, align=Qt.AlignRight|Qt.AlignVCenter)
            self.fit_text(p, QRectF(r.x()+13, r.y()+211, r.width()-26, 17),
                          "اضغطي لتفاصيل العطر  ←" if self.language == "ar" else "Explore this fragrance  →", 10,
                          ROSE, align=align)
            self.hit(r, "catalog_detail:" + str(perfume.get("id") or ""))
        p.restore()
        self._clip_scroll_hits(hit_start)
        self.scroll_indication(p)
        self.fit_text(p, QRectF(416, 495, 275, 17),
                      f"{len(self.catalog)} perfumes  ·  {len(self.available_catalog)} in stock", 10, MUTED)

    def load_arabic_description(self, perfume_id: str):
        """Read persisted Arabic text; never trigger an AI translation from kiosk.

        Prefer descriptionAr bundled in the public catalog. The one-item GET is
        a backwards-compatible read for already-open catalog sessions only.
        """
        if self.language != "ar" or not perfume_id or perfume_id in self.translation_pending or perfume_id in self.arabic_descriptions or perfume_id in self.translation_errors:
            return
        item = next((p for p in self.catalog if str(p.get("id")) == perfume_id), None)
        if not item or not str(item.get("description") or "").strip():
            return
        saved = stored_arabic_description(item)
        if saved:
            self.arabic_descriptions[perfume_id] = saved
            self.update()
            return
        # When the catalog explicitly says translation is missing or stale,
        # don't call AI or pretend a translation exists.
        if "descriptionAr" in item:
            self.translation_errors.add(perfume_id)
            self.update()
            return
        # Compatibility with an older API response lacking descriptionAr.
        self.translation_pending.add(perfume_id)
        worker = Worker(get_arabic_description, perfume_id)
        self.api_workers.append(worker)
        def succeeded(data):
            ar = data.get("descriptionAr") if isinstance(data, dict) else None
            if isinstance(ar, str) and ar.strip():
                self.arabic_descriptions[perfume_id] = ar.strip()
            else:
                self.translation_errors.add(perfume_id)
            self.update()
        def failed(_):
            self.translation_errors.add(perfume_id)
            self.update()
        def finished(w=worker, id_=perfume_id):
            self.translation_pending.discard(id_)
            if w in self.api_workers: self.api_workers.remove(w)
        worker.succeeded.connect(succeeded)
        worker.failed.connect(failed)
        worker.finished.connect(finished)
        worker.start()

    def draw_catalog_detail(self, p: QPainter):
        """Rich full-description view, scrollable when admin copy is longer."""
        item = next((x for x in self.catalog if str(x.get("id")) == self.catalog_detail_id), None)
        if not item:
            self.button(p, QRectF(716, 460, 231, 49), "BACK", "catalog_list", outline=True)
            return
        photo = QRectF(417, 242, 245, 251)
        rounded(p, photo, 19, QColor("#f4e5e1"), QColor("#edd4d0"), 1)
        img = self.images.get(self.catalog_detail_id)
        if img and not img.isNull():
            self.photo_cover(p, img, photo, focus_x=.5, focus_y=.5)
        else:
            self.draw_bottle(p, photo.center().x(), photo.center().y(), .32, 0, .96)
        original_desc = str(item.get("description") or "").strip()
        desc = (self.arabic_descriptions.get(self.catalog_detail_id, original_desc)
                if self.language == "ar" else original_desc)
        if not desc:
            desc = "لم يُضف وصف لهذا العطر بعد" if self.language == "ar" else "No description has been added for this perfume yet."
        right = QRectF(677, 240, 281, 260)
        p.save()
        p.setClipRect(right)
        top = 247 - self.scroll_offset
        self.fit_wrap(p, QRectF(686, top, 263, 58), str(item.get("name") or "Perfume"), 20, INK, bold=True)
        self.fit_text(p, QRectF(687, top+62, 257, 24), str(item.get("fragranceFamily") or ""), 12, ROSE, bold=True)
        try: price = f"${float(item.get('price')):.2f}"
        except (ValueError, TypeError): price = "—"
        self.fit_text(p, QRectF(687, top+88, 256, 22), price, 14, DARK_ROSE, bold=True)
        detail_title = "ABOUT THIS FRAGRANCE" if self.language == "en" else "وصف العطر"
        if self.language == "ar" and original_desc and self.catalog_detail_id not in self.arabic_descriptions:
            detail_title = ("جارٍ ترجمة وصف العطر…" if self.catalog_detail_id in self.translation_pending
                            else "الترجمة العربية غير متوفرة بعد — اعرضي الوصف الأصلي")
        self.fit_text(p, QRectF(686, top+121, 258, 22), detail_title, 12, GOLD, bold=True)
        desc_height = QFontMetrics(font(13, AR_UI if self.language == "ar" else SANS)).boundingRect(
            0, 0, 260, 5000, int(Qt.TextWordWrap), desc).height()
        self.multiline(p, QRectF(686, top+146, 263, max(150, desc_height+8)), desc, 13, INK)
        notes = item.get("notes") or []
        notes_text = "  ·  ".join(str(v) for v in notes if str(v).strip())
        if notes_text:
            note_title = "نفحات العطر" if self.language == "ar" else "FRAGRANCE NOTES"
            self.fit_text(p, QRectF(686, top+163+desc_height, 260, 23), note_title, 11, ROSE, bold=True)
            self.fit_wrap(p, QRectF(686, top+192+desc_height, 260, 48), notes_text, 12, INK)
        p.restore()
        self.scroll_indication(p, "مرّري لقراءة الوصف كاملاً" if self.language == "ar" else "Scroll to read the full description")
        if self.language == "ar" and self.catalog_detail_id in self.translation_errors:
            self.button(p, QRectF(421, 517, 270, 52), "إعادة محاولة الترجمة", "retry_translation", outline=True, small=True)
        self.button(p, QRectF(714, 517, 236, 52), "BACK", "catalog_list", outline=True, small=True)

    def draw_payment(self, p: QPainter):
        number = str((self.order or {}).get("orderNumber") or "")
        self.fit_text(p, QRectF(419, 230, 525, 24), number, 18, INK, bold=True, align=Qt.AlignCenter)
        self.fit_text(p, QRectF(418, 261, 527, 28),
                      "Pay here on the kiosk, or scan securely on your phone" if self.language != "ar" else
                      "ادفعي على هذه الشاشة أو امسحي الرمز للدفع بهاتفك", 13, ROSE, bold=True, align=Qt.AlignCenter)
        if self.checkout_url:
            try:
                import qrcode
                qr = qrcode.QRCode(box_size=1, border=1, error_correction=qrcode.constants.ERROR_CORRECT_M)
                qr.add_data(self.checkout_url)
                qr.make(fit=True)
                bits = qr.get_matrix()
                step = min(5.6, 196/len(bits))
                size = step * len(bits)
                left = 686-size/2
                top = 297
                rounded(p, QRectF(left-7, top-7, size+14, size+14), 9, QColor("white"))
                p.fillRect(QRectF(left, top, size, size), QColor("white"))
                p.setPen(Qt.NoPen)
                p.setBrush(QColor("#5c2b38"))
                for j, row in enumerate(bits):
                    for i, bit in enumerate(row):
                        if bit: p.drawRect(QRectF(left+i*step, top+j*step, step+.1, step+.1))
            except ImportError:
                self.fit_wrap(p, QRectF(435, 331, 510, 93),
                              "Install python3-qrcode on Raspberry Pi to show the Stripe payment QR", 13, DARK_ROSE)
            self.button(p, QRectF(414, 440, 160, 47),
                        "ادفعي هنا" if self.language == "ar" else "PAY ON SCREEN",
                        "open_stripe_here", small=True)
            self.button(p, QRectF(806, 440, 156, 47), "CHECK PAYMENT", "check_payment", outline=True, small=True)
        elif self.voice_upload_state == "uploading":
            self.fit_text(p, QRectF(419, 335, 532, 36), "Uploading voice recording securely…", 14, ROSE, align=Qt.AlignCenter)
        else:
            self.fit_wrap(p, QRectF(435, 319, 500, 75),
                          "Voice upload or Stripe checkout is not ready. Check the error and retry.", 13, DARK_ROSE)
            if self.recorder.file and self.voice_upload_state != "ready":
                self.button(p, QRectF(437, 420, 225, 52), "RETRY VOICE UPLOAD", "retry_voice_upload", outline=True)
            else:
                self.button(p, QRectF(690, 420, 225, 52), "START STRIPE", "start_checkout", outline=True)
        self.fit_text(p, QRectF(421, 504, 520, 20),
                      "Payment is verified through the server. No machines run before payment.", 10, MUTED, align=Qt.AlignCenter)

    def draw_results(self, p: QPainter):
        items = (self.result or {}).get("recommendations", [])[:3]
        if not items:
            if self.catalog_state == "ready" and not self.catalog:
                message = ("السيرفر لم يُرجع عطورًا نشطة. تأكدوا من ربط Railway بقاعدة البيانات الصحيحة وتفعيل العطور."
                           if self.language == "ar" else
                           "Railway returned no active perfume records. Check deployed database and active flags.")
            elif self.catalog_state == "ready" and not self.available_catalog:
                message = (f"يوجد {len(self.catalog)} عطور نشطة، لكن مخزون حاويات العطور فارغ. أضف الكميات من لوحة الإدارة أولًا"
                           if self.language == "ar" else
                           f"{len(self.catalog)} active perfumes found, but none have stock in bins. Restock in admin first.")
            else:
                message = ("لا توجد عطور متاحة ضمن الميزانية الحالية. جرّبوا زيادة الميزانية أو تعديل الاختيارات."
                           if self.language == "ar" else
                           "No in-stock perfumes match your budget or preferences. Try adjusting them.")
            self.multiline(p, QRectF(416, 303, 529, 105), message, 16)
            self.button(p, QRectF(417, 436, 358, 50), "BROWSE THE COLLECTION", "open_catalog", outline=True)
            self.button(p, QRectF(413 if self.language == "ar" else 702, 519, 265, 53),
                        "CHANGE BUDGET", "adjust_budget", outline=True)
            return
        # The backend explicitly reports whether AI or deterministic matching won.
        # Never claim that a rule-based result came from AI.
        engine = str((self.result or {}).get("recommendationEngine", {}).get("type") or "").upper()
        if engine in ("AI", "RULE_BASED"):
            source_label = "AI-POWERED MATCHES" if engine == "AI" else "RULE-BASED MATCHES"
            self.fit_text(p, QRectF(413, 230, 551, 19), source_label, 10, ROSE,
                          bold=True, align=(Qt.AlignRight | Qt.AlignVCenter) if self.language == "ar" else (Qt.AlignLeft | Qt.AlignVCenter))
        for i, item in enumerate(items):
            perfume = item.get("perfume") or {}
            id_ = str(perfume.get("id") or "")
            rect = QRectF(412, 252+i*82, 553, 76)
            on = self.selected_id == id_
            rounded(p, rect, 14, QColor("#f7e6e6") if on else QColor("#fffdfb"),
                    QColor("#bb7886") if on else QColor("#e4d2cc"), 1.35 if on else 1)
            pict = QRectF(rect.right()-71 if self.language == "ar" else rect.x()+9,
                          rect.y()+7, 62, 62)
            rounded(p, pict, 10, QColor("#f1e4e1"))
            img = self.images.get(id_)
            if img:
                pm = img.scaled(59, 59, Qt.KeepAspectRatio, Qt.SmoothTransformation)
                p.drawPixmap(int(pict.center().x() - pm.width()/2), int(pict.center().y() - pm.height()/2), pm)
            else:
                self.fit_text(p, pict, "✿", 24, QColor("#b78c98"), align=Qt.AlignCenter)
            x = rect.x() + (135 if self.language == "ar" else 82)
            self.fit_text(p, QRectF(x, rect.y()+7, 290, 17),
                          str(perfume.get("brand") or "PERFUMIA").upper() + "  ·  " + str(perfume.get("fragranceFamily") or ""), 10, GOLD)
            self.fit_text(p, QRectF(x, rect.y()+25, 310, 23), str(perfume.get("name") or "Perfume"), 17, INK, bold=True)
            reason = ("اختير وفق تفضيلاتك" if self.language == "ar" else
                      str(item.get("reason") or "Selected for you"))
            self.fit_text(p, QRectF(x, rect.y()+52, 320, 16), reason, 10, MUTED)
            try:
                cost = f"${float(perfume.get('price')):.2f}"
            except (TypeError, ValueError):
                cost = "—"
            price_rect = (QRectF(rect.x()+9, rect.y()+9, 87, 23) if self.language == "ar"
                          else QRectF(rect.right()-96, rect.y()+9, 87, 23))
            self.fit_text(p, price_rect, cost, 13, DARK_ROSE, bold=True,
                          align=(Qt.AlignLeft | Qt.AlignVCenter) if self.language == "ar" else (Qt.AlignRight | Qt.AlignVCenter))
            text(p, rect.x()+10 if self.language == "ar" else rect.right()-35,
                 rect.y()+42, 25, 24, "✓" if on else "○", 18,
                 ROSE, align=Qt.AlignCenter)
            self.hit(rect, "pick:"+id_)
        self.step_button(p, "PERSONALIZE", enabled=bool(self.selected_id))


    def draw_stage(self, p: QPainter):
        self.draw_frame(p)
        v = self.values
        if self.stage == "catalog_detail":
            self.draw_catalog_detail(p)
        elif self.stage == "catalog":
            self.draw_catalog(p)
        elif self.stage == "recipient":
            self.field(p, QRectF(415, 307, 548, 59), "RECIPIENT NAME  *", "name", "Tap to enter the name")
            self.field(p, QRectF(415, 414, 548, 59), "AGE (OPTIONAL)", "age", "You can leave this blank")
            self.step_button(p)
        elif self.stage == "occasion":
            self.draw_choice_grid(p, "occasion", OCCASIONS)
            self.step_button(p, "CONTINUE")
        elif self.stage == "budget":
            text(p, 531, 260, 330, 31, "MAXIMUM PERFUME PRICE", 12, MUTED, align=Qt.AlignCenter, tracking=1.2)
            self.button(p, QRectF(859 if self.language == "ar" else 446, 315, 72, 68),
                        "−", "minus", outline=True)
            text(p, 551, 305, 278, 81, f"${self.budget}", 53, DARK_ROSE, serif=True, align=Qt.AlignCenter)
            self.button(p, QRectF(446 if self.language == "ar" else 859, 315, 72, 68),
                        "+", "plus", outline=True)
            text(p, 519, 390, 325, 22, "Adjust in $5 steps", 12, MUTED, align=Qt.AlignCenter)
            for i, amount in enumerate((50, 75, 100, 150)):
                if amount <= self.max_budget():
                    x = 414 + ((3 - i) if self.language == "ar" else i) * 140
                    self.button(p, QRectF(x, 444, 129, 48), f"${amount}",
                                f"budget:{amount}", outline=self.budget != amount, small=True)
            self.step_button(p)
        elif self.stage == "taste":
            know_x, discover_x = ((696, 414) if self.language == "ar" else (414, 696))
            self.option(p, QRectF(know_x, 286, 268, 150), "I know their taste",
                        "Scents and notes they enjoy", "✿", "choose:taste:know", v["taste"] == "know")
            self.option(p, QRectF(discover_x, 286, 268, 150), "Help me discover",
                        "Let personality guide us", "✧", "choose:taste:discover", v["taste"] == "discover")
            self.step_button(p, enabled=bool(v["taste"]))
        elif self.stage in ("families", "notes"):
            self.draw_dynamic_options(p, self.stage, self.family_options() if self.stage == "families" else self.note_options())
        elif self.stage == "personality":
            self.draw_choice_grid(p, "personality", PERSONALITIES)
            self.step_button(p, "CONTINUE")
        elif self.stage == "style":
            self.draw_choice_grid(p, "style", STYLES)
            self.step_button(p, "CONTINUE")
        elif self.stage == "details":
            if v["taste"] == "know":
                self.field(p, QRectF(415, 302, 548, 55), "SCENTS TO AVOID (OPTIONAL)", "dislikes", "Anything they dislike?")
                self.field(p, QRectF(415, 402, 548, 55), "ONE LAST DETAIL (OPTIONAL)", "other", "Anything else we should know?")
            else:
                self.field(p, QRectF(415, 338, 548, 65), "ANYTHING ELSE ABOUT THEM? (OPTIONAL)", "other", "Tell us a little about them")
            self.step_button(p, "FIND THEIR SCENT")
        elif self.stage == "results":
            self.draw_results(p)
        elif self.stage == "checkout":
            chosen = next((i.get("perfume", {}) for i in (self.result or {}).get("recommendations", [])
                           if i.get("perfume", {}).get("id") == self.selected_id), {})
            name = str(chosen.get("name") or "Your perfume")
            rounded(p, QRectF(415, 266, 548, 53), 13, QColor("#f6e4e2"))
            if self.language == "ar":
                text(p, 809, 269, 132, 44, "YOUR SCENT", 10, ROSE,
                     bold=True, align=Qt.AlignRight | Qt.AlignVCenter)
                self.fit_text(p, QRectF(433, 269, 361, 44), name, 17, INK,
                              bold=True, align=Qt.AlignRight | Qt.AlignVCenter)
            else:
                text(p, 432, 269, 113, 44, "YOUR SCENT", 10, ROSE, bold=True, tracking=1.0)
                self.fit_text(p, QRectF(543, 269, 399, 44), name, 17, INK, bold=True)
            self.field(p, QRectF(415, 354, 548, 50), "CONTACT EMAIL  *", "email", "Enter your email address")
            self.field(p, QRectF(415, 438, 548, 50), "PHONE (OPTIONAL)", "phone", "Enter a phone number")
            self.step_button(p, "ADD GIFT MESSAGE")
        elif self.stage == "message":
            # Calm, full-width message preview. The AI status belongs in the header,
            # not a red error bar laid on top of the suggestion.
            caption = "رسالة دافئة، بلمستك الخاصة" if self.language == "ar" else "A greeting with a personal touch"
            self.fit_text(p, QRectF(418, 232, 539, 27), caption, 15, DARK_ROSE,
                          bold=True, align=(Qt.AlignRight | Qt.AlignVCenter) if self.language == "ar" else (Qt.AlignLeft | Qt.AlignVCenter))
            rounded(p, QRectF(415, 270, 549, 110), 19, QColor("#fff9f6"), QColor("#e9d3d3"), 1.1)
            # Restrict message and use word wrap, preserving punctuation direction.
            self.draw_message_with_emoji(p, QRectF(430, 280, 518, 70),
                                         self.values.get("message") or self.default_gift_message(),
                                         font_size=14)
            if self.message_suggestion_status == "loading":
                status = "نجمع كلمات تليق بها…" if self.language == "ar" else "Personalizing your greeting…"
            elif self.message_suggestion_source == "AI":
                status = "رسالة مقترحة خصيصًا لهذه المناسبة" if self.language == "ar" else "Tailored to the occasion"
            else:
                status = "اقتراح جاهز يمكنك تخصيصه" if self.language == "ar" else "A thoughtful suggestion you can edit"
            self.fit_text(p, QRectF(435, 352, 510, 19), status, 10, ROSE,
                          align=(Qt.AlignRight | Qt.AlignVCenter) if self.language == "ar" else (Qt.AlignLeft | Qt.AlignVCenter))
            self.button(p, QRectF(416, 389, 170, 40), "USE SUGGESTED", "use_suggested", outline=True, small=True)
            self.button(p, QRectF(592, 389, 182, 40), "CUSTOM MESSAGE", "edit:message", outline=True, small=True)
            self.button(p, QRectF(780, 389, 182, 40), "REGENERATE AI", "regenerate_message", outline=True, small=True)
            record_label = "STOP RECORDING" if self.recorder.process else "RECORD VOICE"
            self.button(p, QRectF(416, 437, 177, 44), record_label,
                        "voice_stop" if self.recorder.process else "voice_start", small=True)
            self.button(p, QRectF(601, 437, 167, 44), "PLAY VOICE", "voice_play", outline=True, small=True,
                        enabled=bool((self.recorder.file or getattr(self.recorder, "has_recording", False))
                                     and not self.recorder.process))
            self.button(p, QRectF(776, 437, 186, 44), "DELETE VOICE", "voice_delete", outline=True, small=True,
                        enabled=bool(self.recorder.file or getattr(self.recorder, "has_recording", False)))
            if getattr(self.recorder, "local_only", False):
                guidance = ("تسجيل ISD1820 محلي حتى ٩ ثوانٍ؛ الصوت لا يُرسل مع الطلب"
                            if self.language == "ar" else
                            "ISD1820 LOCAL AUDIO · up to 9s in firmware · not sent with the order")
            elif getattr(self.recorder, "chip", None) is not None:
                guidance = ("USB يسجّل حتى تضغطي إيقاف؛ ISD يعيد أول ٩ ثوانٍ فقط" if self.language == "ar" else
                            "USB records until STOP · ISD replays only the first 9 seconds")
            else:
                guidance = ("سجّلي حتى تضغطي إيقاف؛ الصوت يُرفع مع الطلب قبل الدفع" if self.language == "ar" else
                            "Record until STOP · voice uploads with order before payment")
            if self.error:
                guidance = self.error if len(self.error) < 95 else self.error[:92] + "…"
            self.fit_text(p, QRectF(417, 489, 540, 18), guidance, 10, MUTED,
                          align=(Qt.AlignRight | Qt.AlignVCenter) if self.language == "ar" else (Qt.AlignLeft | Qt.AlignVCenter))
            self.step_button(p, "CREATE ORDER", enabled=(self.recorder.process is None))
        elif self.stage == "payment":
            self.draw_payment(p)
        elif self.stage == "success":
            number = str((self.order or {}).get("orderNumber") or "")
            self.fit_text(p, QRectF(426, 261, 517, 25), "ORDER NUMBER", 11, ROSE, bold=True, align=Qt.AlignCenter)
            self.fit_text(p, QRectF(424, 290, 522, 40), number, 24, INK, bold=True, align=Qt.AlignCenter)
            # Hardware steps are intentionally *not* marked completed here. Only
            # actual payment webhook and hardware controller reports may do so.
            status_map = {"PAID":"Payment received · preparing hardware", "QUEUED":"Order paid · queued for hardware", "PROCESSING":"Hardware job is running", "COMPLETED":"Order completed", "FAILED":"Hardware needs attention"}
            pending = status_map.get(self.order_status, "Awaiting Stripe confirmation")
            if self.language == "ar":
                pending = {"PAID":"تم الدفع · جارٍ تجهيز الطلب", "QUEUED":"تم الدفع · الطلب في انتظار التنفيذ", "PROCESSING":"جارٍ تنفيذ الطلب بالهاردوير", "COMPLETED":"اكتمل الطلب", "FAILED":"هناك مشكلة في التنفيذ"}.get(self.order_status, "بانتظار تأكيد الدفع")
            self.fit_text(p, QRectF(431, 333, 507, 30), pending, 13, DARK_ROSE, bold=True, align=Qt.AlignCenter)
            milestones = (("التقاط العطر", "Gripper pickup"), ("إغلاق العلبة", "Box closing"),
                          ("ربط الرسالة", "Message linking"), ("ختم الشمع", "Wax seal"),
                          ("تقييم التجربة", "Feedback"))
            # Based only on actual persisted HardwareJob.status from /track/:token.
            # QR_SCANNING associates the gift message; we never invent a tying sensor.
            order_steps = {"WAITING":-1, "PICKING":0, "PLACING":0,
                           "CLOSING":1, "CONVEYING":1, "QR_SCANNING":2,
                           "WAXING":3, "DONE":4}
            actual = order_steps.get(self.hardware_status, -1)
            if self.hardware_status in ("ERROR", "CANCELLED"):
                actual = -1
            for i, (ar_name, en_name) in enumerate(milestones):
                col = (4-i) if self.language == "ar" else i
                box = QRectF(418+col*109, 390, 101, 57)
                complete = actual > i and self.hardware_status != "WAITING"
                current = actual == i and self.hardware_status != "WAITING"
                bgcolor = QColor("#e9f2e9") if complete else (QColor("#f5dce3") if current else QColor("#f4eceb"))
                rounded(p, box, 12, bgcolor, QColor("#e5d9d5"), 1)
                tone = QColor("#3f7a5c") if complete else (DARK_ROSE if current else MUTED)
                self.fit_text(p, QRectF(box.x()+3, box.y()+6, box.width()-6, 19),
                              "✓" if complete else str(i+1), 12, tone, bold=True, align=Qt.AlignCenter)
                self.fit_text(p, QRectF(box.x()+3, box.y()+29, box.width()-6, 21),
                              ar_name if self.language == "ar" else en_name, 10, tone, align=Qt.AlignCenter)
            self.fit_text(p, QRectF(421, 452, 530, 24),
                          "الالتقاط والإغلاق ومسح الرمز والشمع مرتبطة بحالة الهاردوير، والتقييم قيد التجهيز" if self.language == "ar" else
                          "Pickup, closure, QR and wax are live states; feedback awaits its API",
                          10, MUTED, align=Qt.AlignCenter)
            self.button(p, QRectF(413 if self.language == "ar" else 702, 519, 263, 53),
                        "NEW EXPERIENCE", "home", arrow=True)
        if self.error and self.stage != "message":
            rounded(p, QRectF(411, 231, 551, 31), 10, QColor("#fff0ee"), QColor("#dbaaaf"), 1)
            self.fit_text(p, QRectF(424, 232, 525, 28), self.error, 12, DARK_ROSE)


    def draw_message_with_emoji(self, p: QPainter, rect: QRectF, value: str,
                                *, font_size: int = 14, background_hint: bool = False):
        """Draw the written greeting and its actual emoji sprites without tofu squares.

        Keep the original Unicode emoji in the submitted message. Only the painter
        replaces missing color-emoji font glyphs with the matching sprite cells.
        """
        clean = str(value or "")
        matched = []
        for glyph in sorted(EMOJI_COORDS, key=len, reverse=True):
            if glyph in clean:
                matched += [glyph] * clean.count(glyph)
                clean = clean.replace(glyph, "")
        clean = " ".join(clean.split())
        has_badges = bool(matched) and not self.emoji_sprite.isNull()
        text_rect = QRectF(rect.x(), rect.y(), rect.width(),
                           rect.height() - (32 if has_badges else 0))
        self.fit_wrap(p, text_rect, clean or ("" if has_badges else value), font_size,
                      MUTED if background_hint else INK)
        if has_badges:
            # Up to eight icons; more are still stored faithfully in the message.
            count = min(8, len(matched))
            glyphs = matched[:count]
            gap, side = 3, 26
            x = (rect.right() - (side + gap) * count) if self.language == "ar" else rect.x()
            y = rect.bottom() - side - 1
            for glyph in glyphs:
                row, col = EMOJI_COORDS[glyph]
                p.drawPixmap(QRectF(x, y, side, side), self.emoji_sprite,
                             QRectF(col * 96, row * 96, 96, 96))
                x += side + gap

    def draw_keyboard(self, p: QPainter):
        if not self.editor:
            return
        p.fillRect(QRectF(0, 0, 1000, 600), rgba("#30202a", 208))
        # One centered input panel, proportioned to the 7-inch 1024x600 screen.
        rounded(p, QRectF(80, 48, 840, 508), 25, QColor("#fff8f5"), QColor("#dfbcbb"), 1.3)
        labels = {"name": "RECIPIENT NAME", "age": "RECIPIENT AGE", "dislikes": "SCENTS TO AVOID",
                  "other": "MORE DETAILS", "email": "CONTACT EMAIL", "phone": "CONTACT PHONE",
                  "message": "YOUR PERSONAL MESSAGE"}
        # Keep the translated field name clear of the Cancel button.
        title_rect = QRectF(130, 77, 609, 39)
        self.fit_text(p, title_rect, labels.get(self.editor, "TYPE HERE"), 16,
                      DARK_ROSE, bold=True,
                      align=Qt.AlignRight | Qt.AlignVCenter if self.language == "ar" else Qt.AlignLeft | Qt.AlignVCenter)
        self.button(p, QRectF(757, 77, 120, 39), "CANCEL", "kb:cancel", outline=True, small=True)
        rounded(p, QRectF(123, 129, 754, 67), 14, QColor("#fffefd"), QColor("#dcc8c6"), 1.2)
        preview = self.values[self.editor]
        preview_rect = QRectF(142, 132, 714, 60)
        is_rtl_entry = self.keyboard_lang == "ar" and self.editor not in ("email", "phone", "age")
        if self.editor == "message":
            self.draw_message_with_emoji(p, preview_rect, preview or "Tap the keys below...",
                                         font_size=16, background_hint=not bool(preview))
        else:
            self.fit_text(p, preview_rect, preview or "Tap the keys below...", 19,
                          INK if preview else MUTED,
                          align=(Qt.AlignRight | Qt.AlignVCenter) if is_rtl_entry else (Qt.AlignLeft | Qt.AlignVCenter))

        # Tap any part of the input to reposition the insertion point.
        self.hit(preview_rect, "kb:caret")
        # Visual caret in single-line fields; position can also be moved by arrows.
        if self.editor != "message" and (time.monotonic() % 1.1) < .65:
            from PyQt5.QtGui import QFontMetrics
            value = self.values[self.editor]
            face = "Noto Sans Arabic" if is_rtl_entry else SANS
            offset = QFontMetrics(font(19, face)).horizontalAdvance(value[:self.keyboard_cursor])
            xcaret = preview_rect.right()-offset-8 if is_rtl_entry else preview_rect.left()+offset+2
            xcaret = max(preview_rect.left()+2, min(xcaret, preview_rect.right()-2))
            p.setPen(QPen(ROSE, 2))
            p.drawLine(int(xcaret), int(preview_rect.top()+12), int(xcaret), int(preview_rect.bottom()-12))
        # Two caret navigation controls for editing long text (including emoji).
        self.button(p, QRectF(627, 77, 52, 39), "◀", "kb:left", outline=True, small=True)
        self.button(p, QRectF(686, 77, 52, 39), "▶", "kb:right", outline=True, small=True)

        rows = (("💗", "💕", "❤️", "🌸", "💐", "🌷", "✨", "🎁", "🥰", "😊"),
                ("🎉", "🎂", "💝", "🎀", "🌹", "💖", "🤍", "💜", "😍", "🦋"),
                ("🌟", "💌", "💫", "😘", "🌼", "🌺", "♥", "☀", "⭐", "🫶")) if self.keyboard_emoji else i18n.keyboard_rows(
                    self.keyboard_lang, symbols=self.keyboard_symbols,
                    numeric=self.editor in ("age", "phone"))
        for row_number, letters in enumerate(rows):
            count = len(letters)
            gap = 6
            key_width = min(68, (739 - gap * (count - 1)) / count)
            total_width = key_width * count + gap * (count - 1)
            x_start = 500 - total_width / 2
            y = 215 + row_number * 75
            for index, letter in enumerate(letters):
                # The first key in Arabic is placed on the RIGHT (ض), not left.
                rtl_keys = self.keyboard_lang == "ar" and not self.keyboard_symbols and not self.keyboard_emoji
                column = count - 1 - index if rtl_keys else index
                rect = QRectF(x_start + column * (key_width + gap), y, key_width, 63)
                rounded(p, rect, 11, QColor("#fffefd"), QColor("#e4d0ce"), 1)
                glyph = letter if rtl_keys else (letter.upper() if self.shift else letter)
                glyph_font = 22 if rtl_keys else 25 if self.keyboard_emoji else 19
                if self.keyboard_emoji:
                    if not self.emoji_sprite.isNull():
                        src = QRectF(index*96, row_number*96, 96, 96)
                        dst = rect.adjusted(6, 5, -6, -5)
                        p.drawPixmap(dst, self.emoji_sprite, src)
                    else:
                        self.fit_text(p, rect, glyph, 20, INK, align=Qt.AlignCenter)
                else:
                    self.fit_text(p, rect.adjusted(2, 0, -2, 0), glyph, glyph_font, INK,
                                  align=Qt.AlignCenter)
                self.hit(rect, "kb:key:" + letter)

        def key(rect, label, action, primary=False):
            rounded(p, rect, 12, QColor("#aa5d73") if primary else QColor("#f4e5e5"),
                    None if primary else QColor("#dfc6c7"), 1)
            self.fit_text(p, rect.adjusted(4, 0, -4, 0), label, 14,
                          QColor("white") if primary else DARK_ROSE,
                          bold=True, align=Qt.AlignCenter)
            self.hit(rect, action)

        arabic_mode = self.keyboard_lang == "ar" and not self.keyboard_symbols and not self.keyboard_emoji
        key(QRectF(126, 457, 114, 58), "English" if self.keyboard_lang == "ar" else "العربية", "kb:lang")
        key(QRectF(247, 457, 104, 58), "123 / #", "kb:symbols")
        if self.editor == "message":
            if self.keyboard_emoji:
                key(QRectF(354, 457, 72, 58), "ABC", "kb:emoji")
            else:
                emoji_rect = QRectF(354, 457, 72, 58)
                rounded(p, emoji_rect, 12, QColor("#f4e5e5"), QColor("#dfc6c7"), 1)
                if not self.emoji_sprite.isNull():
                    p.drawPixmap(QRectF(370, 468, 40, 38), self.emoji_sprite, QRectF(9*96, 0, 96, 96))
                else:
                    self.fit_text(p, emoji_rect, "EMOJI", 10, DARK_ROSE, align=Qt.AlignCenter)
                self.hit(emoji_rect, "kb:emoji")
        if arabic_mode:
            if self.editor != "message":
                key(QRectF(358, 457, 68, 58), "،", "kb:ar_comma")
            key(QRectF(433, 457, 143, 58), "مسافة", "kb:space")
            key(QRectF(583, 457, 62, 58), "؟", "kb:ar_question")
        else:
            if self.editor == "message":
                pass
            elif self.editor == "phone":
                key(QRectF(358, 457, 68, 58), "+", "kb:key:+")
            elif self.editor == "age":
                key(QRectF(358, 457, 68, 58), "C", "kb:clear")
            else:
                key(QRectF(358, 457, 68, 58), "⇧", "kb:shift")
            key(QRectF(433, 457, 143, 58), "SPACE", "kb:space")
            key(QRectF(583, 457, 62, 58), "@", "kb:at")
        key(QRectF(652, 457, 73, 58), "⌫", "kb:back")
        key(QRectF(732, 457, 142, 58), "تم ✓" if self.language == "ar" else "DONE ✓",
            "kb:done", True)


    def draw_busy(self, p: QPainter):
        p.fillRect(QRectF(0, 0, 1000, 600), rgba("#392b30", 105))
        rounded(p, QRectF(305, 222, 390, 158), 22, QColor("#fffaf6"), QColor("#e8ccc6"))
        angle = int(time.monotonic()*115) % 360
        p.setPen(QPen(ROSE, 4))
        p.setBrush(Qt.NoBrush)
        p.drawArc(QRectF(478, 253, 45, 45), angle*16, 272*16)
        msg = "Curating their fragrance edit…" if self.stage == "details" else "Registering your gift…"
        text(p, 324, 317, 352, 36, msg, 15, DARK_ROSE, align=Qt.AlignCenter)


    def paintEvent(self, _):
        """Do not leak active QPainter instances when a UI exception occurs.

        On Qt some uncaught paint exceptions would otherwise leave a blank panel
        and print thousands of QPainter::begin errors on every animation frame.
        """
        painter = QPainter(self)
        try:
            painter.setRenderHint(QPainter.Antialiasing, True)
            painter.setRenderHint(QPainter.TextAntialiasing, True)
            painter.setRenderHint(QPainter.SmoothPixmapTransform, True)
            painter.scale(self.width() / 1000, self.height() / 600)
            self.hitboxes = []
            i18n.LANG = self.language
            if self._paint_failure:
                self.draw_render_error(painter)
                return
            elapsed = time.monotonic() - self.since
            self.background(painter, elapsed)
            if self.stage == "welcome":
                self.draw_splash(painter, elapsed)
            else:
                self.draw_stage(painter)
            self.footer(painter)
            if self.editor:
                self.draw_keyboard(painter)
                self.hitboxes = [(r, a) for r, a in self.hitboxes if a.startswith("kb:")]
            if self.busy:
                self.draw_busy(painter)
                self.hitboxes = []
            if time.monotonic() < self.notice_until:
                rounded(painter, QRectF(313, 532, 375, 31), 15, QColor("#492f3b"))
                self.fit_text(painter, QRectF(325, 532, 351, 31), self.notice, 11,
                              QColor("white"), bold=True, align=Qt.AlignCenter)
        except Exception:
            detail = traceback.format_exc()
            self._paint_failure = detail.splitlines()[-1][:200]
            self.hitboxes = []
            self.frame.stop()  # Stop repeated failing redraws.
            if _CRASH_STREAM is not None:
                _CRASH_STREAM.write("\n=== PERFUMIA painting error ===\n" + detail + "\n")
            print(detail, file=sys.stderr)
            try:
                self.draw_render_error(painter)
            except Exception:
                pass
        finally:
            if painter.isActive():
                painter.end()

    def draw_render_error(self, p: QPainter):
        p.fillRect(QRectF(0, 0, 1000, 600), QColor("#fff8f4"))
        rounded(p, QRectF(165, 130, 670, 330), 25, QColor("#f9edef"), QColor("#dfc0c4"))
        text(p, 200, 174, 600, 72,
             "تعذّر عرض هذه الشاشة" if self.language == "ar" else "A display error occurred",
             27, DARK_ROSE, bold=True, align=Qt.AlignCenter)
        text(p, 210, 255, 580, 58,
             "يرجى إعادة تشغيل PERFUMIA. الخطأ محفوظ في سجل التطبيق."
             if self.language == "ar" else "Please restart PERFUMIA. Details were saved in the error log.",
             17, INK, align=Qt.AlignCenter)
        self.fit_text(p, QRectF(195, 360, 610, 50), self._paint_failure, 12,
                      MUTED, align=Qt.AlignCenter)


_CRASH_STREAM = None


def install_crash_logging():
    global _CRASH_STREAM
    logdir = Path.home() / ".local" / "state" / "perfumia-kiosk"
    logdir.mkdir(parents=True, exist_ok=True)
    _CRASH_STREAM = (logdir / "errors.log").open("a", encoding="utf-8", buffering=1)
    try:
        faulthandler.enable(file=_CRASH_STREAM, all_threads=True)
    except Exception:
        pass

    def log_unhandled(exc_type, exc, tb):
        # PyQt can abort the whole GUI for an uncaught Python slot exception.
        # Replace the default hook so the session stays alive and log context.
        _CRASH_STREAM.write("\n=== PERFUMIA exception " + time.strftime("%Y-%m-%d %H:%M:%S") + " ===\n")
        traceback.print_exception(exc_type, exc, tb, file=_CRASH_STREAM)
        traceback.print_exception(exc_type, exc, tb)

    sys.excepthook = log_unhandled


def main() -> int:
    install_crash_logging()
    parser = argparse.ArgumentParser(description="PERFUMIA touch kiosk · live Railway API")
    parser.add_argument("--windowed", action="store_true", help="Run in a resizable window")
    args = parser.parse_args()
    QApplication.setAttribute(Qt.AA_EnableHighDpiScaling, True)
    application = QApplication(sys.argv[:1])
    application.setApplicationName("PERFUMIA")
    application.setOrganizationName("PERFUMIA")
    screen = Atelier(windowed=args.windowed)
    screen.setFocusPolicy(Qt.StrongFocus)
    # Close the recorder/player on normal exit and terminal interruption.
    application.aboutToQuit.connect(lambda: screen.recorder.discard())
    signal.signal(signal.SIGINT, lambda *_: application.quit())
    signal.signal(signal.SIGTERM, lambda *_: application.quit())
    screen.show() if args.windowed else screen.showFullScreen()
    return application.exec_()


if __name__ == "__main__":
    raise SystemExit(main())
