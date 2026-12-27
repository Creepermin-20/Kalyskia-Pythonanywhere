# Runes of Kalyskia — Card Browser

Flask-backed card browser. Each card is stored as a self-contained `.krd` binary file containing its JSON metadata and complete pre-rendered PNG image. The root `cards.json` is a library index that points to those files.

## Run locally

```bash
python -m venv .venv
# Linux/macOS:
source .venv/bin/activate
# Windows PowerShell:
# .venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000.

## Project structure

```text
kalyskia-card-browser/
├── app.py
├── krd.py
├── create_krd.py
├── read_krd.py
├── cards.json             # Index of installed KRD files
├── cards/
│   ├── lich-bound-oracle.krd
│   └── ...
├── static/
│   ├── css/
│   ├── js/
│   ├── images/runes/
│   └── frames/
└── templates/
```

## KRD v1 binary structure

All integer fields are big-endian:

| Field | Size |
|---|---:|
| Signature (`KRD\\0`) | 4 bytes |
| Version (`1`) | 2 bytes |
| JSON payload length | 4 bytes |
| PNG payload length | 8 bytes |
| UTF-8 JSON payload | Variable |
| Complete PNG image payload | Variable |

The JSON retains the card's metadata and markdown-like rules notation, including rune tokens such as `{S}`. The PNG is the complete pre-rendered card image.

## Library index

`cards.json` contains references to the installed cards. Each `.krd` file contains the actual metadata and image.

```json
{
  "format_version": 1,
  "cards": [
    {
      "id": "lich-bound-oracle",
      "file": "cards/lich-bound-oracle.krd"
    }
  ]
}
```

To add a card, place its `.krd` file in `cards/` and add an entry to the `cards` array. The embedded metadata is used by the browser for search, sorting, and the detail view.

## Shared visual assets

- Rune symbols remain in `static/images/runes/` and are used to render `{...}` notation in rules text and costs.
- Frame images remain in `static/frames/` for facade fallback.
- The full card image is embedded in each `.krd`; no separate card image file is needed.

## Search

- `t:spell` searches the card type and subtype (`typeline`).
- `c:flame` searches `frame.color`.
- Multiple color filters are ORed: `c:earth c:flame`.
- `s:1ST` searches the normalized set. `First Edition` maps to `1ST`.
- `r:"draw a card"` searches rules text.
- Different filter groups are combined with AND. Unqualified terms search card names.


## Create and inspect individual cards

Create a card from a metadata JSON and its complete PNG:

```bash
python create_krd.py card.json card.png my-card.krd
```

Inspect a card:

```bash
python read_krd.py my-card.krd
```

Extract its contents:

```bash
python read_krd.py my-card.krd --extract extracted-card
```
