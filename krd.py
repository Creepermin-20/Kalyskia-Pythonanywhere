from __future__ import annotations

import json
import struct
from pathlib import Path
from typing import Any

SIGNATURE = b"KRD\x00"
VERSION = 1
HEADER_FORMAT = ">4sHIQ"
HEADER_SIZE = struct.calcsize(HEADER_FORMAT)
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"

# Defensive limits for imported card files (adjust if the project needs larger cards).
MAX_JSON_SIZE = 4 * 1024 * 1024
MAX_IMAGE_SIZE = 64 * 1024 * 1024


class KRDFormatError(ValueError):
    """Raised when a file is not a valid supported KRD card."""


def read_krd_bytes(data: bytes) -> tuple[dict[str, Any], bytes]:
    if len(data) < HEADER_SIZE:
        raise KRDFormatError("File is too small to contain a KRD header.")

    signature, version, json_length, image_length = struct.unpack(
        HEADER_FORMAT, data[:HEADER_SIZE]
    )

    if signature != SIGNATURE:
        raise KRDFormatError("Invalid KRD signature.")
    if version != VERSION:
        raise KRDFormatError(f"Unsupported KRD version: {version}.")
    if json_length == 0 or json_length > MAX_JSON_SIZE:
        raise KRDFormatError("Invalid or excessive metadata length.")
    if image_length == 0 or image_length > MAX_IMAGE_SIZE:
        raise KRDFormatError("Invalid or excessive card image length.")

    expected_size = HEADER_SIZE + json_length + image_length
    if len(data) != expected_size:
        raise KRDFormatError(
            f"File length mismatch: header describes {expected_size} bytes, "
            f"but file contains {len(data)} bytes."
        )

    json_start = HEADER_SIZE
    json_end = json_start + json_length
    try:
        card = json.loads(data[json_start:json_end].decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise KRDFormatError(f"Invalid card JSON: {exc}") from exc

    if not isinstance(card, dict):
        raise KRDFormatError("Card metadata must be a JSON object.")

    image = data[json_end:]
    if not image.startswith(PNG_SIGNATURE):
        raise KRDFormatError("Card image payload is not a PNG.")

    return card, image


def read_krd(path: str | Path) -> tuple[dict[str, Any], bytes]:
    return read_krd_bytes(Path(path).read_bytes())


def write_krd(
    output_path: str | Path,
    card: dict[str, Any],
    image_path: str | Path,
) -> Path:
    if not isinstance(card, dict):
        raise TypeError("Card metadata must be a dictionary.")

    image = Path(image_path).read_bytes()
    if not image.startswith(PNG_SIGNATURE):
        raise KRDFormatError("Card image must be a PNG.")

    metadata = json.dumps(
        card, ensure_ascii=False, separators=(",", ":")
    ).encode("utf-8")

    if not metadata or len(metadata) > MAX_JSON_SIZE:
        raise KRDFormatError("Metadata is empty or exceeds the size limit.")
    if len(image) > MAX_IMAGE_SIZE:
        raise KRDFormatError("Card image exceeds the size limit.")

    header = struct.pack(
        HEADER_FORMAT, SIGNATURE, VERSION, len(metadata), len(image)
    )
    output = Path(output_path)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(header + metadata + image)
    return output
