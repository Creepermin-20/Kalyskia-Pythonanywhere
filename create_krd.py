import argparse
import json
from pathlib import Path

from krd import write_krd


def main():
    parser = argparse.ArgumentParser(
        description="Create a self-contained Runes of Kalyskia .krd card."
    )
    parser.add_argument("card_json", help="Path to the card metadata JSON")
    parser.add_argument("card_png", help="Path to the complete card PNG")
    parser.add_argument("output_krd", help="Destination .krd file")
    args = parser.parse_args()

    with Path(args.card_json).open("r", encoding="utf-8") as file:
        card = json.load(file)

    output = write_krd(args.output_krd, card, args.card_png)
    print(f"Created {output}")


if __name__ == "__main__":
    main()
