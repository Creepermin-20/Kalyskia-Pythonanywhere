import argparse
import json
from pathlib import Path

from krd import read_krd


def main():
    parser = argparse.ArgumentParser(
        description="Inspect or extract a Runes of Kalyskia .krd card."
    )
    parser.add_argument("card_krd", help="Path to the .krd file")
    parser.add_argument(
        "--extract",
        metavar="FOLDER",
        help="Extract card.json and card.png into this folder"
    )
    args = parser.parse_args()

    card, image = read_krd(args.card_krd)
    print("Valid KRD file")
    print(f"Version: 1")
    print(f"Name: {card.get('name', 'Unnamed card')}")
    print(f"Image: {len(image)} bytes")

    if args.extract:
        folder = Path(args.extract)
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "card.json").write_text(
            json.dumps(card, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8"
        )
        (folder / "card.png").write_bytes(image)
        print(f"Extracted files to {folder}")


if __name__ == "__main__":
    main()
