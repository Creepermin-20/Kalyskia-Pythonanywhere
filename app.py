from __future__ import annotations

import json
from io import BytesIO
from pathlib import Path

from flask import Flask, abort, jsonify, render_template, send_file, send_from_directory

from krd import KRDFormatError, read_krd

BASE_DIR = Path(__file__).resolve().parent
CARDS_FILE = BASE_DIR / "cards.json"
CARDS_DIR = BASE_DIR / "cards"
FRAMES_DIR = BASE_DIR / "static" / "frames"

FRAME_NAMES = {
    "absence", "aether-weft", "bastion", "caldera", "earth", "flame",
    "kragor", "lightning", "mirell", "oakhaven", "soul", "tidecoil",
    "verath", "vex", "voltaic", "water",
}
SET_ALIASES = {"first edition": "1ST", "1st": "1ST"}

app = Flask(__name__)


def normalize_set(value) -> str:
    text = str(value or "").strip()
    return SET_ALIASES.get(text.casefold(), text.upper())


def load_card_index() -> list[dict]:
    with CARDS_FILE.open("r", encoding="utf-8") as file:
        source = json.load(file)

    if not isinstance(source, dict) or source.get("format_version") != 1:
        raise ValueError("cards.json must be a KRD library index (format_version 1).")

    entries = source.get("cards")
    if not isinstance(entries, list):
        raise ValueError("cards.json must contain a 'cards' array.")

    return entries


def resolve_card_file(relative_path: str) -> Path:
    # Only allow paths within the project's cards directory.
    candidate = (BASE_DIR / relative_path).resolve()
    cards_root = CARDS_DIR.resolve()
    if candidate != cards_root and cards_root not in candidate.parents:
        raise ValueError("Card path points outside the cards directory.")
    if candidate.suffix.lower() != ".krd" or not candidate.is_file():
        raise FileNotFoundError(f"KRD card file not found: {relative_path}")
    return candidate


def load_cards() -> dict[str, dict]:
    cards = {}
    for entry in load_card_index():
        if not isinstance(entry, dict):
            continue
        card_id = str(entry.get("id", "")).strip()
        relative_path = str(entry.get("file", "")).strip()
        if not card_id or not relative_path:
            continue
        if card_id in cards:
            raise ValueError(f"Duplicate card ID in cards.json: {card_id}")

        path = resolve_card_file(relative_path)
        card, _image = read_krd(path)
        # The index ID is the stable library key; metadata ID, if present, must agree.
        embedded_id = card.get("id")
        if embedded_id and embedded_id != card_id:
            raise ValueError(f"Card ID mismatch in {path.name}: {embedded_id} != {card_id}")
        card["id"] = card_id
        cards[card_id] = card

    return cards


def get_card_image(card_id: str) -> bytes:
    for entry in load_card_index():
        if isinstance(entry, dict) and entry.get("id") == card_id:
            path = resolve_card_file(str(entry.get("file", "")))
            _card, image = read_krd(path)
            return image
    abort(404)


def find_frame(frame_color: str) -> str | None:
    frame_color = (frame_color or "").strip().lower()
    if frame_color not in FRAME_NAMES or not FRAMES_DIR.is_dir():
        return None
    for path in FRAMES_DIR.iterdir():
        if path.is_file() and path.stem.lower() == frame_color:
            return f"/frame-assets/{path.name}"
    return None


def serialize_card(card_id: str, card: dict) -> dict:
    result = dict(card)
    result["id"] = card_id
    result["image_url"] = f"/api/cards/{card_id}/image"
    result["frame_url"] = find_frame(card.get("frame", {}).get("color", ""))
    result["set_code"] = normalize_set(card.get("set", ""))
    return result


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/cards")
def api_cards():
    try:
        cards = load_cards()
    except (OSError, ValueError, json.JSONDecodeError, KRDFormatError) as exc:
        return jsonify({"error": str(exc)}), 500
    return jsonify([serialize_card(card_id, card) for card_id, card in cards.items()])


@app.get("/api/cards/<card_id>")
def api_card(card_id: str):
    try:
        card = load_cards().get(card_id)
    except (OSError, ValueError, json.JSONDecodeError, KRDFormatError) as exc:
        return jsonify({"error": str(exc)}), 500
    if card is None:
        abort(404)
    return jsonify(serialize_card(card_id, card))


@app.get("/api/cards/<card_id>/image")
def api_card_image(card_id: str):
    try:
        image = get_card_image(card_id)
    except (OSError, ValueError, KRDFormatError) as exc:
        return jsonify({"error": str(exc)}), 500
    return send_file(BytesIO(image), mimetype="image/png", download_name=f"{card_id}.png")


@app.get("/frame-assets/<path:filename>")
def frame_asset(filename: str):
    return send_from_directory(FRAMES_DIR, filename)


if __name__ == "__main__":
    app.run(debug=True)
