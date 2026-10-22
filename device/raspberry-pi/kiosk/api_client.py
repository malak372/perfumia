"""Minimal, dependency-free client for PERFUMIA's published NestJS API.

Exactly the same public routes and field names used by apps/web/src/shared/api.ts.
No local dummy recommendations, credentials, or simulator fallbacks.
"""
from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.parse
from pathlib import Path
import urllib.request
from typing import Any

DEFAULT_API_URL = "https://perfumia-production.up.railway.app"
MAX_RESPONSE_BYTES = 3 * 1024 * 1024


class ApiError(Exception):
    """Actionable network/HTTP/response error, safe to show on the kiosk."""


def api_origin() -> str:
    # VITE_API_URL is the website's build-time variable; native Python needs
    # a runtime variable. Respect either, with PERFUMIA_API_URL taking priority.
    origin = (os.getenv("PERFUMIA_API_URL") or os.getenv("VITE_API_URL")
              or DEFAULT_API_URL).split(",", 1)[0].strip().rstrip("/")
    if not re.fullmatch(r"https://[^\s/]+(?:/[^?#]*)?", origin):
        raise ApiError("Configure PERFUMIA_API_URL with an HTTPS API address.")
    return origin


def _request(path: str, *, method: str = "GET", data: dict[str, Any] | None = None,
             guest_token: str | None = None, timeout_seconds: int = 17) -> Any:
    if not path.startswith("/") or path.startswith("//"):
        raise ValueError("Invalid API path")
    headers = {"Accept": "application/json", "User-Agent": "PERFUMIA-RaspberryPi/2.0"}
    if data is not None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    else:
        body = None
    if guest_token:
        headers["x-guest-token"] = guest_token
    req = urllib.request.Request(api_origin() + path, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout_seconds) as response:
            raw = response.read(MAX_RESPONSE_BYTES + 1)
            if len(raw) > MAX_RESPONSE_BYTES:
                raise ApiError("The server returned an unexpectedly large response.")
    except urllib.error.HTTPError as exc:
        try:
            obj = json.loads(exc.read(32768).decode("utf-8"))
            message = obj.get("message", obj.get("error")) if isinstance(obj, dict) else None
            if isinstance(message, list):
                message = ", ".join(str(item) for item in message)
            if not isinstance(message, str) or not message:
                message = "Request failed"
        except (ValueError, UnicodeError):
            message = "Request failed"
        raise ApiError(f"{message} (HTTP {exc.code})") from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise ApiError("Cannot reach the PERFUMIA server. Check Wi-Fi and try again.") from exc
    try:
        return json.loads(raw.decode("utf-8"))
    except (UnicodeError, json.JSONDecodeError) as exc:
        raise ApiError("The PERFUMIA server returned an invalid response.") from exc


def catalog_snapshot() -> dict:
    """Same GET/catalog filter as GiftFinder.tsx, plus accurate empty-state counts.

    This does not add fake scents or fetch from administrator-only routes.
    """
    value = _request("/user/perfumes")
    if not isinstance(value, list) or any(not isinstance(p, dict) for p in value):
        raise ApiError("The perfume catalog format is not supported.")
    # The public endpoint returns all *active* perfume records, including
    # out-of-stock items. A missing inStock flag is treated conservatively for
    # ordering, but must never erase a legitimate family/note from the catalog.
    active = [p for p in value if p.get("active") is not False]
    available = [p for p in active if p.get("inStock") is True or
                 (p.get("inStock") is None and _positive_stock(p.get("availableStock")))]
    return {
        "allPerfumes": active,        # show real notes / families even before bin restocking
        "perfumes": available,        # ONLY server-confirmed in-stock candidates
        "total": len(value),
        "active": len(active),
        "available": len(available),
        "unavailable": len(active) - len(available),
    }


def _positive_stock(value: Any) -> bool:
    try:
        return float(value) > 0
    except (ValueError, TypeError):
        return False


def list_perfumes() -> list[dict]:
    """Public catalog in the same shape as the website's listPerfumes()."""
    return catalog_snapshot()["perfumes"]


def recommend(*, name: str, age: str, occasion: str, budget: int,
              taste: str, families: list[str], notes: list[str],
              personality: str, personal_style: str, dislikes: str,
              other: str) -> dict:
    """Mirror GiftFinder.tsx submitRecommendation() for identical matching semantics."""
    if not name.strip() or len(name.strip()) > 80:
        raise ApiError("Please enter a recipient name (up to 80 characters).")
    if age and (not age.isdigit() or not 1 <= int(age) <= 120):
        raise ApiError("Age must be between 1 and 120, or left blank.")
    if not 1 <= budget <= 100000:
        raise ApiError("Please choose a valid fragrance budget.")
    if taste not in ("know", "discover"):
        raise ApiError("Please choose whether you know their fragrance taste.")
    personalities = {"calm": "Calm & gentle", "confident": "Bold & confident",
                     "elegant": "Elegant & sophisticated", "cheerful": "Cheerful & energetic"}
    styles = {"classic": "Classic & timeless", "minimal": "Simple & minimal",
              "modern": "Modern & trendy", "expressive": "Creative & expressive"}
    extra = [
        f"Gift occasion: {occasion}." if occasion else "",
        "The gift buyer does not know the recipient's fragrance preferences. Do not assume they like particular notes or fragrance families." if taste == "discover" else "",
        f"Recipient personality (a loose gifting cue, not a known fragrance preference): {personalities[personality]}." if taste == "discover" and personality in personalities else "",
        f"Recipient personal style (a loose gifting cue): {styles[personal_style]}." if taste == "discover" and personal_style in styles else "",
        f"Recipient dislikes these scents: {dislikes.strip()}." if taste == "know" and dislikes.strip() else "",
        f"Other known details: {other.strip()}." if other.strip() else "",
    ]
    payload: dict[str, Any] = {
        "recipientName": name.strip(),
        "budget": int(budget),
        "fragrancePreferences": families[:20] if taste == "know" else [],
        "preferredNotes": notes[:20] if taste == "know" else [],
    }
    if age:
        payload["age"] = int(age)
    desc = " ".join(filter(None, extra))[:500]
    if desc:
        payload["description"] = desc
    result = _request("/user/recommendations", method="POST", data=payload)
    if not isinstance(result, dict) or not isinstance(result.get("recommendations"), list) or not result.get("preferenceId") or not result.get("recommendationRunId"):
        raise ApiError("The server did not return a complete recommendation session.")
    return result


def suggest_gift_message(*, recipient_name: str, occasion: str, language: str,
                         recipient_age: str = "", personality: str = "", personal_style: str = "",
                         details: str = "", families: list[str] | None = None,
                         notes: list[str] | None = None, selected_perfume: str = "") -> dict:
    """Actual server AI attempt; source reports AI or TEMPLATE (never guess)."""
    payload = {
        "recipientName": recipient_name.strip()[:80],
        "occasion": occasion if occasion in ("Birthday", "Anniversary", "Thank you", "Just because") else "",
        "language": language if language in ("ar", "en") else "en",
        "personality": personality,
        "personalStyle": personal_style,
        "personalDetails": details.strip()[:250],
        "fragranceFamilies": (families or [])[:10],
        "fragranceNotes": (notes or [])[:12],
        "selectedPerfumeName": selected_perfume[:100],
    }
    if recipient_age.isdigit() and 1 <= int(recipient_age) <= 120:
        payload["recipientAge"] = int(recipient_age)
    # Gift copy may try two providers with 10s each; allow a bounded reply.
    result = _request("/user/personalization/suggest-message", method="POST", data=payload,
                      timeout_seconds=28)
    if not isinstance(result, dict) or result.get("source") not in ("AI", "TEMPLATE"):
        raise ApiError("Gift message suggestion response is invalid")
    value = result.get("message")
    if not isinstance(value, str) or not value.strip() or len(value) > 1000:
        raise ApiError("Gift message suggestion is empty")
    return result


def create_order(result: dict, perfume_id: str, email: str, phone: str,
                 message_type: str, message: str) -> dict:
    """Creates a REAL order with source KIOSK; the server reserves stock.

    Payment and hardware execution are controlled by the deployed backend, NOT this app.
    """
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email.strip()):
        raise ApiError("A valid contact email is required for guest orders.")
    if message_type not in ("TEXT", "VOICE"):
        raise ApiError("Select a written greeting or a greeting with voice.")
    if not message.strip():
        raise ApiError("Write a gift message or keep the suggested greeting.")
    if len(message) > 1000 or len(phone) > 30:
        raise ApiError("The message or phone number is too long.")
    if perfume_id not in [item.get("perfume", {}).get("id") for item in result.get("recommendations", []) if isinstance(item, dict)]:
        raise ApiError("Choose a perfume from the current recommendations.")
    token = result.get("guestToken")
    if not token:
        raise ApiError("The guest recommendation session expired. Please start again.")
    payload = {
        "preferenceId": result["preferenceId"],
        "recommendationRunId": result["recommendationRunId"],
        "selectedPerfumeId": perfume_id,
        "source": "KIOSK",
        "contactEmail": email.strip(),
        "giftMessageType": message_type,
    }
    if phone.strip():
        payload["contactPhone"] = phone.strip()
    payload["messageText"] = message.strip()
    value = _request("/user/orders", method="POST", data=payload, guest_token=token)
    if not isinstance(value, dict) or not value.get("orderNumber"):
        raise ApiError("The server returned an incomplete order confirmation.")
    return value


def create_kiosk_checkout(order: dict, guest_token: str) -> dict:
    order_id = str(order.get("id") or "")
    if not re.fullmatch(r"[0-9a-fA-F-]{36}", order_id):
        raise ApiError("No valid order ID for payment")
    response = _request(f"/user/payments/orders/{order_id}/kiosk-checkout",
                        method="POST", guest_token=guest_token)
    url = response.get("url") if isinstance(response, dict) else None
    if not isinstance(url, str) or not url.startswith("https://checkout.stripe.com/"):
        raise ApiError("Stripe did not provide a hosted checkout page")
    return response


def track_order(tracking_path: str) -> dict:
    if not re.fullmatch(r"/track/[0-9a-fA-F-]{36}", tracking_path):
        raise ApiError("Invalid order-tracking path")
    result = _request(tracking_path)
    if not isinstance(result, dict) or not result.get("orderNumber"):
        raise ApiError("Order tracking is unavailable")
    return result


def upload_voice(order_id: str, guest_token: str, wav_file: str) -> dict:
    if not re.fullmatch(r"[0-9a-fA-F-]{36}", order_id):
        raise ApiError("Invalid order ID")
    blob = Path(wav_file).read_bytes()
    if not blob or len(blob) > 10 * 1024 * 1024:
        raise ApiError("Voice recording must be 10MB or smaller")
    boundary = "----PerfumiaKioskVoiceUpload7b"
    data = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"message.wav\"\r\n"
            "Content-Type: audio/wav\r\n\r\n").encode() + blob + f"\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request(
        api_origin() + f"/user/orders/{order_id}/personalization/voice",
        data=data, method="POST",
        headers={"Accept":"application/json", "Content-Type": f"multipart/form-data; boundary={boundary}",
                 "x-guest-token": guest_token, "User-Agent": "PERFUMIA-RaspberryPi/2.0"})
    try:
        with urllib.request.urlopen(req, timeout=40) as response:
            answer = response.read(32768)
            return json.loads(answer.decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise ApiError(f"Voice upload rejected by server (HTTP {e.code})") from e
    except (urllib.error.URLError, OSError, ValueError) as e:
        raise ApiError("Could not upload voice. Check microphone/network and retry.") from e


def get_arabic_description(perfume_id: str) -> dict:
    """AI translation of stored admin description; never fabricate offline copy."""
    if not re.fullmatch(r"[0-9a-fA-F-]{36}", str(perfume_id)):
        raise ApiError("Invalid perfume identifier")
    result = _request(f"/user/perfumes/{perfume_id}/description/ar", timeout_seconds=27)
    if not isinstance(result, dict) or result.get("source") not in ("AI", "ORIGINAL"):
        raise ApiError("The translation service returned an invalid response")
    return result
