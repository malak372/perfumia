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
import time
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

from api_client import ApiError, catalog_snapshot, create_order, recommend
import i18n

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
    "message": ("10 / YOUR MESSAGE", "Make it", "personal.", "Add your own message, or choose no message."),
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
            blob = res.read(800001)
            return blob if len(blob) <= 800000 else None
    except Exception:
        return None

def eased_out_cubic(x: float) -> float:
    return 1 - (1 - max(0, min(1, x))) ** 3


def rgba(hex_value: str, alpha: int) -> QColor:
    value = QColor(hex_value)
    value.setAlpha(max(0, min(255, alpha)))
    return value


AR_UI = "Noto Sans Arabic"
AR_DISPLAY = "Noto Sans Arabic"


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
    value = i18n.tr(value)
    arabic = i18n.has_arabic(value)
    p.setPen(color)
    chosen_family = (AR_DISPLAY if serif else AR_UI) if arabic else (SERIF if serif else SANS)
    chosen_size = min(size, 33) if arabic and serif else size
    chosen_font = font(chosen_size, chosen_family, bold, 0 if arabic else tracking)
    # Keep the *full* Arabic heading inside its rectangle. No cut words or ellipsis.
    if arabic:
        while chosen_size > 15 and QFontMetrics(chosen_font).horizontalAdvance(value) > w - 22:
            chosen_size -= 1
            chosen_font = font(chosen_size, chosen_family, bold)
        if (int(align) & int(Qt.AlignHorizontal_Mask)) == int(Qt.AlignLeft):
            align = (int(align) & ~int(Qt.AlignHorizontal_Mask)) | int(Qt.AlignRight)
    p.setFont(chosen_font)
    p.drawText(QRectF(x, y, w, h), int(align), value)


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
        self.stage = "welcome"
        self.catalog_return_stage = "welcome"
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
        self.keyboard_symbols = False
        self.shift = False
        self.options_page = 0
        self.result: dict | None = None
        self.order: dict | None = None
        self.selected_id = ""
        self.reset_values()
        self.frame = QTimer(self)
        self.frame.setInterval(40)
        self.frame.timeout.connect(self.tick)
        self.frame.start()
        self.fetch_catalog()

    def reset_values(self):
        self.values = {"name": "", "age": "", "occasion": "", "taste": "",
                       "personality": "", "style": "", "dislikes": "", "other": "",
                       "email": "", "phone": "", "message": "", "message_type": "TEXT"}
        self.budget = 90  # Matches the website's budget starting value.
        self.families: list[str] = []
        self.notes: list[str] = []
        self.result = None
        self.order = None
        self.selected_id = ""
        self.images.clear()

    def flow(self) -> list[str]:
        base = ["recipient", "occasion", "budget", "taste"]
        if self.values["taste"] == "know":
            base += ["families", "notes"]
        elif self.values["taste"] == "discover":
            base += ["personality", "style"]
        return base + ["details", "results", "checkout", "message", "success"]

    def move(self, page: str):
        self.stage = page
        self.error = ""
        self.options_page = 0
        self.since = time.monotonic()
        self.update()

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
        items = self.catalog[self.options_page*4:(self.options_page+1)*4]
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
                    img = QImage.fromData(blob)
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
                        img = QImage.fromData(blob)
                        if not img.isNull():
                            self.images[perfume_id] = QPixmap.fromImage(img)
                            self.update()
                worker.succeeded.connect(image_loaded)
                worker.finished.connect(lambda w=worker: self.image_workers.remove(w) if w in self.image_workers else None)
                worker.start()
        self.start_task(call, (), loaded)

    def send_order(self):
        if not self.result or not self.selected_id:
            self.error = "Select a fragrance first."
            return
        v = self.values
        def call():
            return create_order(self.result, self.selected_id, v["email"], v["phone"],
                                v["message_type"], v["message"])
        def loaded(response):
            self.order = response
            # Guest bearer token is only retained until confirmation, not saved to disk.
            self.result = None
            self.move("success")
        self.start_task(call, (), loaded)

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
            if v["message_type"] == "TEXT" and not v["message"].strip():
                self.error = "Write your message or select No message."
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
        elif action == "retry_catalog":
            self.fetch_catalog()
        elif action == "discover_instead":
            self.values["taste"] = "discover"
            self.move("personality")
        elif action == "adjust_budget":
            self.move("budget")
        elif action == "back":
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
            self.editor = action.split(":", 1)[1]
            self.original_edit_value = self.values.get(self.editor, "")
            self.keyboard_lang = ("ar" if self.language == "ar" and self.editor in
                                  ("name", "dislikes", "other", "message") else "en")
            self.keyboard_symbols, self.shift = False, False
        elif action.startswith("choose:"):
            _, field, value = action.split(":", 2)
            self.choose(field, value)
        elif action in ("prev-options", "next-options"):
            self.options_page = max(0, self.options_page + (1 if action == "next-options" else -1))
            if self.stage == "catalog":
                self.options_page = min(self.options_page, max(0, (len(self.catalog)-1)//4))
                self.load_catalog_images()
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
            self.values[self.editor] = self.values[self.editor][:-1]
        elif action == "kb:space":
            self.append_key(" ")
        elif action == "kb:at":
            self.append_key("@")
        elif action == "kb:dot":
            self.append_key(".")
        elif action == "kb:com":
            for c in ".com":
                self.append_key(c)
        elif action == "kb:lang":
            self.keyboard_lang = "ar" if self.keyboard_lang == "en" else "en"
            self.keyboard_symbols = False
        elif action == "kb:symbols":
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
            self.values[self.editor] = current + character

    def tick(self):
        if not self.busy and self.stage != "welcome" and time.monotonic() - self.last_activity > (90 if self.stage == "success" else 240):
            self.editor = None
            self.reset_values()
            self.move("welcome")
        self.update()

    def mousePressEvent(self, event):
        if event.button() != Qt.LeftButton:
            return
        self.last_activity = time.monotonic()
        point = QPointF(event.x() * 1000 / self.width(), event.y() * 600 / self.height())
        for rect, action in reversed(self.hitboxes):
            if rect.contains(point):
                if action.startswith("edit:"):
                    key = action.split(":", 1)[1]
                    self.original_edit_value = self.values[key]
                self.click(action)
                return

    def mouseMoveEvent(self, event):
        point = QPointF(event.x() * 1000 / self.width(), event.y() * 600 / self.height())
        new_hover = next((action for rect, action in reversed(self.hitboxes) if rect.contains(point)), "")
        if new_hover != self.hover:
            self.hover = new_hover
            self.setCursor(Qt.PointingHandCursor if new_hover else Qt.ArrowCursor)

    def keyPressEvent(self, event):
        self.last_activity = time.monotonic()
        key = event.key()
        if self.editor:
            if key in (Qt.Key_Enter, Qt.Key_Return):
                self.keyboard_click("kb:done")
            elif key == Qt.Key_Escape:
                self.keyboard_click("kb:cancel")
            elif key == Qt.Key_Backspace:
                self.keyboard_click("kb:back")
            elif event.text() and event.text().isprintable():
                self.append_key(event.text())
            event.accept()
            self.update()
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
        direction_icon = "←" if self.language == "ar" else "↗"
        label_text = i18n.tr(label, self.language)
        if arrow:
            label_text = (direction_icon + "  " + label_text) if self.language == "ar" else (label_text + "  " + direction_icon)
        visible_length = len(label_text)
        font_size = 12 if small else 15
        if visible_length > 18:
            font_size = 11 if small else 13
        if visible_length > 24:
            font_size = 10 if small else 12
        self.fit_text(p, rect.adjusted(12, 0, -12, 0), label_text,
                      font_size, fg, bold=True, align=Qt.AlignCenter)
        self.hit(rect, action, enabled)


    def fit_text(self, p: QPainter, rect: QRectF, value: str, size=14, color=INK,
                 *, bold=False, align=Qt.AlignLeft | Qt.AlignVCenter):
        value = i18n.tr(str(value))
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
        p.drawText(rect, int(align), value)

    def multiline(self, p: QPainter, r: QRectF, value: str, size=13, color=MUTED, *, center=False):
        value = i18n.tr(str(value))
        arabic = i18n.has_arabic(value)
        p.setFont(font(size, AR_UI if arabic else SANS))
        p.setPen(color)
        # PyQt5 variants can expose TextFlag and Alignment as incompatible enum
        # classes; OR their integer values, never the enum objects themselves.
        flags = int(Qt.TextWordWrap) | int(Qt.AlignTop)
        flags |= int(Qt.AlignHCenter if center else (Qt.AlignRight if arabic else Qt.AlignLeft))
        p.drawText(r, flags, value)

    def fit_wrap(self, p: QPainter, rect: QRectF, value: str, size=14, color=INK, *, bold=False,
                 align=Qt.AlignLeft | Qt.AlignTop):
        value = i18n.tr(str(value))
        arabic = i18n.has_arabic(value)
        family = AR_UI if arabic else SANS
        if arabic and (int(align) & int(Qt.AlignHorizontal_Mask)) == int(Qt.AlignLeft):
            align = (int(align) & ~int(Qt.AlignHorizontal_Mask)) | int(Qt.AlignRight)
        # Let choices occupy up to two lines, reducing size before cropping.
        flags = int(Qt.TextWordWrap) | int(align)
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
        active = selected or self.hover == action
        rect_fill = QColor("#fffaf7") if not active else QColor("#f7e5e6")
        rect_edge = QColor("#e8d3ce") if not active else QColor("#ba7585")
        rounded(p, rect, 16, rect_fill, rect_edge, 1.5 if selected else 1)
        x, y = rect.x(), rect.y()
        if self.language == "ar":
            # RTL: glyph on right, text flowing right-to-left, check on left.
            glyph_x = rect.right() - 51
            label_rect = QRectF(x+31, y+11, rect.width()-90, 46)
            hint_rect = QRectF(x+31, y+58, rect.width()-90, 40)
            check_x = x + 12
        else:
            glyph_x = x + 16
            label_rect = QRectF(x+58, y+12, rect.width()-88, 38)
            hint_rect = QRectF(x+58, y+52, rect.width()-88, 34)
            check_x = rect.right()-27
        ellipse(p, glyph_x, y+18, 34, 34,
                QColor("#f5dedb") if not selected else QColor("#d7a2a5"))
        text(p, glyph_x, y+16, 34, 34, glyph, 18,
             QColor("#a85b69"), serif=True, align=Qt.AlignCenter)
        self.fit_wrap(p, label_rect, label, 13, INK, bold=True)
        self.fit_wrap(p, hint_rect, hint, 10, MUTED)
        if selected:
            ellipse(p, check_x, y+12, 18, 18, QColor("#af6573"))
            text(p, check_x, y+12, 18, 18, "✓", 11, QColor("white"), bold=True, align=Qt.AlignCenter)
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


    def language_switch(self, p: QPainter, x: float, y: float):
        # Always visible; leave the backend selection values untouched.
        rect = QRectF(x, y, 143, 43)
        rounded(p, rect, 20, QColor("#fff8f6"), QColor("#ddb9bd"), 1.2)
        current = "English" if self.language == "ar" else "العربية"
        self.fit_text(p, rect.adjusted(8, 0, -8, 0), current, 12, DARK_ROSE,
                      bold=True, align=Qt.AlignCenter)
        self.hit(rect, "toggle_language")

    def draw_splash(self, p: QPainter, elapsed: float):
        """One task, one strong CTA. Photo cannot obscure the copy on a 1024×600 panel."""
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
        self.draw_brand(p, 47, 36)
        self.language_switch(p, 307, 48)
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
        text(p, 38, 430, 299, 26, code, 11, QColor("#ffdcce"), bold=True, tracking=2.0)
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
        text(p, 413, 33, 260, 25, "A PERSONAL PERFUME JOURNEY", 10, QColor("#9c706b"), bold=True, tracking=1.3)
        progress_label = ("COLLECTION" if self.stage == "catalog" else
                          f"STEP  {position+1:02d}  /  {len(flow):02d}")
        text(p, 649, 33, 155, 25, progress_label, 10, QColor("#956964"), align=Qt.AlignRight | Qt.AlignVCenter, tracking=1.0)
        self.language_switch(p, 819, 24)
        # Progress line highlights every completed step.
        rounded(p, QRectF(414, 82, 547, 4), 2, QColor("#efdeda"))
        filled = 547 if self.stage == "catalog" else 547 * (position + 1) / len(flow)
        progress_x = 414 + 547 - filled if self.language == "ar" else 414
        rounded(p, QRectF(progress_x, 82, filled, 4), 2, QColor("#b76b79"))
        title = {
            "catalog": "Explore our fragrances",
            "recipient": "Who is this gift for?", "occasion": "What are we celebrating?",
            "budget": "Choose your budget.", "taste": "Do you know their fragrance taste?",
            "families": "Which scents do they enjoy?", "notes": "Which fragrance notes do they enjoy?",
            "personality": "Describe their personality.", "style": "How would you describe their style?",
            "details": "A little more about them.", "results": "Their fragrance edit.",
            "checkout": "Let's make it yours.", "message": "Make the gift personal.",
            "success": "Beautifully saved."
        }[self.stage]
        text(p, 410, 131, 563, 46, title, 25 if len(title) > 29 else 28,
             QColor("#522d2c"), serif=True)
        helper = {
            "catalog": "Real perfumes from our collection. Stock status is shown on each card.",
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
            "message": "Personal note or no message — the choice is yours.",
            "success": "Your order was created and is awaiting payment."
        }[self.stage]
        self.multiline(p, QRectF(413, 188, 550, 44), helper, 13, MUTED)
        if self.stage != "success":
            self.button(p, QRectF(413, 519, 138, 53), "BACK", "back", outline=True, small=True)


    def step_button(self, p: QPainter, caption="CONTINUE", enabled=True):
        self.button(p, QRectF(702, 519, 265, 53), caption.upper(), "next", enabled=enabled, arrow=True)


    def draw_choice_grid(self, p: QPainter, field: str, values):
        for idx, (value, label, hint, glyph) in enumerate(values):
            row, col = divmod(idx, 2)
            if self.language == "ar":
                col = 1 - col
            rect = QRectF(414+col*278, 270+row*112, 264, 102)
            self.option(p, rect, label, hint, glyph, f"choose:{field}:{value}", self.values[field] == value)


    def draw_dynamic_options(self, p: QPainter, field: str, choices: list[str]):
        """Families and notes from ALL active perfumes; no fabricated matches."""
        if choices and self.catalog_state == "ready" and not self.available_catalog:
            self.fit_wrap(p, QRectF(417, 230, 538, 25), self.stock_notice(),
                          10, DARK_ROSE)
        if not choices:
            rounded(p, QRectF(415, 259, 548, 149), 18, QColor("#fffdfb"), QColor("#e7d1ce"))
            self.fit_text(p, QRectF(432, 272, 508, 22),
                          "LIVE COLLECTION" if self.catalog_state == "ready" else "CATALOG CONNECTION",
                          12, ROSE, bold=True)
            self.multiline(p, QRectF(432, 307, 510, 94), self.catalog_empty_message(field), 14, INK)
            self.button(p, QRectF(415, 438, 259, 53), "RETRY LIVE CATALOG", "retry_catalog", outline=True, small=True)
            if self.values.get("taste") == "know":
                self.button(p, QRectF(690, 438, 273, 53), "HELP ME DISCOVER", "discover_instead", outline=True, small=True)
            self.step_button(p, "CONTINUE · OPTIONAL")
            return

        total_pages = max(1, math.ceil(len(choices) / 4))
        self.options_page = min(self.options_page, total_pages - 1)
        subset = choices[self.options_page*4:(self.options_page+1)*4]
        selected = self.families if field == "families" else self.notes
        for i, value in enumerate(subset):
            row, col = divmod(i, 2)
            if self.language == "ar":
                col = 1 - col
            rect = QRectF(414 + col*281, 254 + row*105, 267, 94)
            is_chosen = value in selected
            rounded(p, rect, 13, QColor("#f6e2e4") if is_chosen else QColor("#fffdf9"),
                    QColor("#b87584") if is_chosen else QColor("#e8d5d1"), 1.2)
            label = str(value)
            # Two lines for long fragrance names; no single-line ellipsis.
            # Use smaller text only for extremely long backend values.
            label_size = 12 if len(label) > 35 else 13
            label_rect = (QRectF(rect.x()+43, rect.y()+15, rect.width()-54, 68)
                          if self.language == "ar" else
                          QRectF(rect.x()+14, rect.y()+15, rect.width()-54, 68))
            self.fit_wrap(p, label_rect, label, label_size, INK, bold=is_chosen)
            icon_x = rect.x()+5 if self.language == "ar" else rect.right()-35
            text(p, icon_x, rect.y(), 29, rect.height(), "✓" if is_chosen else "+",
                 17, ROSE, align=Qt.AlignCenter)
            self.hit(rect, f"choose:{field}:{value}")
        text(p, 417, 470, 280, 26, f"{len(selected)} selected   ·   page {self.options_page+1} / {total_pages}", 11, MUTED)
        if self.options_page > 0:
            self.button(p, QRectF(755, 462, 85, 43), "PREV", "prev-options", outline=True, small=True)
        if self.options_page + 1 < total_pages:
            self.button(p, QRectF(850, 462, 109, 43), "MORE", "next-options", outline=True, small=True)
        self.step_button(p, "CONTINUE · OPTIONAL")


    def draw_catalog(self, p: QPainter):
        """Read-only catalog: all active products, no fake availability or orders."""
        if self.catalog_state == "loading":
            self.multiline(p, QRectF(420, 287, 530, 76),
                           "Loading perfumes from the published PERFUMIA API…", 17, INK)
            return
        if self.catalog_state == "error":
            self.multiline(p, QRectF(420, 276, 530, 111),
                           "Cannot load perfumes. Check the Railway connection and retry.", 15, DARK_ROSE)
            self.button(p, QRectF(655, 443, 295, 51), "RETRY LIVE CATALOG", "retry_catalog", outline=True)
            return
        if not self.catalog:
            self.multiline(p, QRectF(418, 267, 530, 110),
                           "The published API returned no active perfumes. Check the Railway deployment and its database.", 15, DARK_ROSE)
            self.button(p, QRectF(650, 440, 300, 51), "RETRY LIVE CATALOG", "retry_catalog", outline=True)
            return
        page_size = 4
        pages = max(1, math.ceil(len(self.catalog) / page_size))
        self.options_page = min(self.options_page, pages - 1)
        items = self.catalog[self.options_page*page_size:(self.options_page+1)*page_size]
        for i, perfume in enumerate(items):
            row, col = divmod(i, 2)
            if self.language == "ar":
                col = 1-col
            rect = QRectF(414+col*279, 250+row*118, 266, 107)
            # Do not override an explicit out-of-stock response from Railway.
            available = perfume.get("inStock") is True
            if perfume.get("inStock") is None:
                try:
                    available = float(perfume.get("availableStock") or 0) > 0
                except (ValueError, TypeError):
                    available = False
            rounded(p, rect, 16, QColor("#fffefa"), QColor("#ead4d0"), 1.2)
            pic = QRectF(rect.x()+7, rect.y()+8, 80, 91)
            rounded(p, pic, 10, QColor("#f4e8e4"))
            image = self.images.get(str(perfume.get("id") or ""))
            if image:
                scaled = image.scaled(78, 86, Qt.KeepAspectRatio, Qt.SmoothTransformation)
                p.drawPixmap(int(pic.center().x() - scaled.width()/2),
                             int(pic.center().y() - scaled.height()/2), scaled)
            else:
                self.draw_bottle(p, pic.center().x(), pic.center().y()+2, .15, 0, .87)
            x = rect.x()+96
            name = str(perfume.get("name") or "—")
            self.fit_wrap(p, QRectF(x, rect.y()+8, 162, 39), name, 13, INK, bold=True)
            fam = str(perfume.get("fragranceFamily") or "")
            self.fit_text(p, QRectF(x, rect.y()+46, 162, 19), fam, 10, MUTED)
            try:
                price = f"${float(perfume.get('price')):.2f}"
            except (TypeError, ValueError):
                price = "—"
            self.fit_text(p, QRectF(x, rect.y()+64, 160, 18), price, 12, DARK_ROSE, bold=True)
            state = ("IN STOCK" if available else "OUT OF STOCK")
            self.fit_text(p, QRectF(x, rect.y()+84, 160, 16), state, 10,
                          QColor("#408269") if available else QColor("#aa6573"), bold=True)
        self.fit_text(p, QRectF(415, 469, 250, 33),
                      f"{len(self.catalog)} perfumes  ·  {len(self.available_catalog)} in stock", 11, MUTED)
        if self.options_page > 0:
            self.button(p, QRectF(699, 469, 112, 39), "PREV", "prev-options", outline=True, small=True)
        if self.options_page + 1 < pages:
            self.button(p, QRectF(828, 469, 132, 39), "MORE", "next-options", outline=True, small=True)

    def draw_results(self, p: QPainter):
        items = (self.result or {}).get("recommendations", [])[:3]
        if not items:
            if self.catalog_state == "ready" and not self.catalog:
                message = ("السيرفر لم يُرجع عطورًا نشطة. تأكدوا من ربط Railway بقاعدة البيانات الصحيحة وتفعيل العطور."
                           if self.language == "ar" else
                           "Railway returned no active perfume records. Check deployed database and active flags.")
            elif self.catalog_state == "ready" and not self.available_catalog:
                message = (f"يوجد {len(self.catalog)} عطور نشطة، لكن مخزون البنات صفر. أضيفوا الكميات من لوحة الأدمن أولًا."
                           if self.language == "ar" else
                           f"{len(self.catalog)} active perfumes found, but none have stock in bins. Restock in admin first.")
            else:
                message = ("لا توجد عطور متاحة ضمن الميزانية الحالية. جرّبوا زيادة الميزانية أو تعديل الاختيارات."
                           if self.language == "ar" else
                           "No in-stock perfumes match your budget or preferences. Try adjusting them.")
            self.multiline(p, QRectF(416, 303, 529, 105), message, 16)
            self.button(p, QRectF(417, 436, 358, 50), "BROWSE THE COLLECTION", "open_catalog", outline=True)
            self.button(p, QRectF(702, 519, 265, 53), "CHANGE BUDGET", "adjust_budget", outline=True)
            return
        for i, item in enumerate(items):
            perfume = item.get("perfume") or {}
            id_ = str(perfume.get("id") or "")
            rect = QRectF(412, 252+i*82, 553, 76)
            on = self.selected_id == id_
            rounded(p, rect, 14, QColor("#f7e6e6") if on else QColor("#fffdfb"),
                    QColor("#bb7886") if on else QColor("#e4d2cc"), 1.35 if on else 1)
            pict = QRectF(rect.x()+9, rect.y()+7, 62, 62)
            rounded(p, pict, 10, QColor("#f1e4e1"))
            img = self.images.get(id_)
            if img:
                pm = img.scaled(59, 59, Qt.KeepAspectRatio, Qt.SmoothTransformation)
                p.drawPixmap(int(pict.center().x() - pm.width()/2), int(pict.center().y() - pm.height()/2), pm)
            else:
                self.draw_bottle(p, pict.center().x(), pict.center().y(), .13, 0, .95)
            x = rect.x() + 82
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
            self.fit_text(p, QRectF(rect.right()-96, rect.y()+9, 87, 23), cost,
                          13, DARK_ROSE, bold=True, align=Qt.AlignRight | Qt.AlignVCenter)
            text(p, rect.right()-35, rect.y()+42, 25, 24, "✓" if on else "○", 18,
                 ROSE, align=Qt.AlignCenter)
            self.hit(rect, "pick:"+id_)
        self.step_button(p, "PERSONALIZE", enabled=bool(self.selected_id))


    def draw_stage(self, p: QPainter):
        self.draw_frame(p)
        v = self.values
        if self.stage == "catalog":
            self.draw_catalog(p)
        elif self.stage == "recipient":
            self.field(p, QRectF(415, 307, 548, 59), "RECIPIENT NAME  *", "name", "Tap to enter the name")
            self.field(p, QRectF(415, 414, 548, 59), "AGE (OPTIONAL)", "age", "You can leave this blank")
            self.step_button(p)
        elif self.stage == "occasion":
            self.draw_choice_grid(p, "occasion", OCCASIONS)
            self.step_button(p, "CONTINUE · OPTIONAL")
        elif self.stage == "budget":
            text(p, 531, 260, 330, 31, "MAXIMUM PERFUME PRICE", 12, MUTED, align=Qt.AlignCenter, tracking=1.2)
            self.button(p, QRectF(446, 315, 72, 68), "−", "minus", outline=True)
            text(p, 551, 305, 278, 81, f"${self.budget}", 53, DARK_ROSE, serif=True, align=Qt.AlignCenter)
            self.button(p, QRectF(859, 315, 72, 68), "+", "plus", outline=True)
            text(p, 519, 390, 325, 22, "Adjust in $5 steps", 12, MUTED, align=Qt.AlignCenter)
            for i, amount in enumerate((50, 75, 100, 150)):
                if amount <= self.max_budget():
                    self.button(p, QRectF(414 + i*140, 444, 129, 48), f"${amount}", f"budget:{amount}", outline=self.budget != amount, small=True)
            self.step_button(p)
        elif self.stage == "taste":
            self.option(p, QRectF(414, 286, 268, 150), "I know their taste", "Scents and notes they enjoy", "✿", "choose:taste:know", v["taste"] == "know")
            self.option(p, QRectF(696, 286, 268, 150), "Help me discover", "Let personality guide us", "✧", "choose:taste:discover", v["taste"] == "discover")
            self.step_button(p, enabled=bool(v["taste"]))
        elif self.stage in ("families", "notes"):
            self.draw_dynamic_options(p, self.stage, self.family_options() if self.stage == "families" else self.note_options())
        elif self.stage == "personality":
            self.draw_choice_grid(p, "personality", PERSONALITIES)
            self.step_button(p, "CONTINUE · OPTIONAL")
        elif self.stage == "style":
            self.draw_choice_grid(p, "style", STYLES)
            self.step_button(p, "CONTINUE · OPTIONAL")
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
            text(p, 432, 269, 113, 44, "YOUR SCENT", 10, ROSE, bold=True, tracking=1.0)
            self.fit_text(p, QRectF(543, 269, 399, 44), name, 17, INK, bold=True)
            self.field(p, QRectF(415, 354, 548, 50), "CONTACT EMAIL  *", "email", "Enter your email address")
            self.field(p, QRectF(415, 438, 548, 50), "PHONE (OPTIONAL)", "phone", "Enter a phone number")
            self.step_button(p, "ADD GIFT MESSAGE")
        elif self.stage == "message":
            text(p, 415, 265, 513, 23, "HOW WOULD YOU LIKE TO PERSONALIZE IT?", 11, ROSE, bold=True, tracking=1.0)
            self.button(p, QRectF(415, 305, 262, 60), "WRITTEN NOTE", "choose:message_type:TEXT", outline=v["message_type"] != "TEXT")
            self.button(p, QRectF(694, 305, 269, 60), "NO MESSAGE", "choose:message_type:NONE", outline=v["message_type"] != "NONE")
            if v["message_type"] == "TEXT":
                self.field(p, QRectF(415, 410, 548, 59), "YOUR PERSONAL MESSAGE", "message", "Tap to write your message")
            else:
                self.multiline(p, QRectF(418, 411, 540, 54), "Your chosen fragrance can be registered without adding a written message.", 13)
            text(p, 415, 477, 532, 27, "ORDER RESERVES STOCK · PAYMENT NOT YET COMPLETED", 10,
                 QColor("#a87872"), tracking=.7)
            self.step_button(p, "CREATE ORDER")
        elif self.stage == "success":
            self.lotus(p, 689, 310, 75)
            number = str((self.order or {}).get("orderNumber") or "")
            text(p, 450, 373, 487, 28, "ORDER NUMBER", 12, ROSE, bold=True, align=Qt.AlignCenter, tracking=1.2)
            self.fit_text(p, QRectF(429, 404, 526, 52), number, 29, INK, bold=True, align=Qt.AlignCenter)
            self.multiline(p, QRectF(454, 465, 477, 46),
                           "Saved successfully. Payment has not been made yet.", 14, MUTED, center=True)
            self.button(p, QRectF(702, 519, 263, 53), "NEW EXPERIENCE", "home", arrow=True)
        if self.error:
            rounded(p, QRectF(411, 231, 551, 31), 10, QColor("#fff0ee"), QColor("#dbaaaf"), 1)
            self.fit_text(p, QRectF(424, 232, 525, 28), self.error, 12, DARK_ROSE)


    def draw_keyboard(self, p: QPainter):
        if not self.editor:
            return
        p.fillRect(QRectF(0, 0, 1000, 600), rgba("#3a2529", 199))
        rounded(p, QRectF(89, 52, 822, 503), 25, QColor("#fff9f5"), QColor("#e0bfbd"), 1.3)
        labels = {"name": "RECIPIENT NAME", "age": "RECIPIENT AGE", "dislikes": "SCENTS TO AVOID",
                  "other": "MORE DETAILS", "email": "CONTACT EMAIL", "phone": "CONTACT PHONE",
                  "message": "YOUR PERSONAL MESSAGE"}
        text(p, 130, 68, 675, 35, labels.get(self.editor, "TYPE HERE"), 13, DARK_ROSE, bold=True, tracking=1.4)
        self.button(p, QRectF(774, 75, 104, 38), "CANCEL", "kb:cancel", outline=True, small=True)
        rounded(p, QRectF(128, 118, 745, 69), 13, QColor("#fffdfb"), QColor("#e0c8c6"), 1)
        preview = self.values[self.editor]
        self.fit_text(p, QRectF(143, 128, 713, 50), preview or "Tap the keys below...", 19,
                      INK if preview else MUTED)
        if self.editor == "age" or self.editor == "phone":
            rows = ["1234567890"]
        elif self.keyboard_symbols:
            rows = ["1234567890", "@.-_/:;!?+", "#$%&*()'\"="]
        elif self.keyboard_lang == "ar":
            rows = ["ضصثقفغعهخح", "شسيبلاتنمك", "ظطذدزروةىي"]
        else:
            rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
        for row_num, letters in enumerate(rows):
            count = len(letters)
            w = min(65, (733 - 7 * (count - 1)) / count)
            start = 500 - (w * count + 7 * (count-1))/2
            y = 214+row_num*74
            for i, letter in enumerate(letters):
                rect = QRectF(start+i*(w+7), y, w, 62)
                rounded(p, rect, 10, QColor("#ffffff"), QColor("#e2d2cd"))
                text(p, rect.x(), rect.y(), rect.width(), rect.height(),
                     letter.upper() if self.shift else letter, 21, INK, align=Qt.AlignCenter)
                self.hit(rect, "kb:key:"+letter)
        def key(rect, label, action, primary=False):
            rounded(p, rect, 11, QColor("#ad6278") if primary else QColor("#f4e9e7"),
                    None if primary else QColor("#e1ccca"))
            self.fit_text(p, rect.adjusted(5, 0, -5, 0), label, 12, QColor("white") if primary else DARK_ROSE,
                          bold=True, align=Qt.AlignCenter)
            self.hit(rect, action)
        key(QRectF(126, 449, 96, 62), "عربي/EN", "kb:lang")
        key(QRectF(231, 449, 95, 62), "123 / #", "kb:symbols")
        key(QRectF(334, 449, 74, 62), "⇧", "kb:shift")
        key(QRectF(416, 449, 99, 62), "SPACE", "kb:space")
        key(QRectF(523, 449, 62, 62), "@", "kb:at")
        key(QRectF(593, 449, 58, 62), ".", "kb:dot")
        key(QRectF(658, 449, 64, 62), "⌫", "kb:back")
        key(QRectF(730, 449, 145, 62), "DONE ✓", "kb:done", True)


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
    screen.show() if args.windowed else screen.showFullScreen()
    return application.exec_()


if __name__ == "__main__":
    raise SystemExit(main())
