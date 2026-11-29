"""Extract transparent model artwork from every mapped ORBAT profile page."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from io import BytesIO
from pathlib import Path
from typing import Any

from PIL import Image
from pypdf import PdfReader


ROOT = Path(__file__).resolve().parents[2]
CARD_MANIFEST = ROOT / "src" / "assets" / "orbat-card-manifest.json"
OUTPUT = ROOT / "public" / "ships"
IMAGE_MANIFEST = ROOT / "src" / "assets" / "ship-image-manifest.json"


def decoded_image(image_file: Any) -> Image.Image:
    image = image_file.image.convert("RGBA")
    image_object = image_file.indirect_reference.get_object()
    mask_reference = image_object.get("/SMask")
    if mask_reference is None:
        return image
    mask = mask_reference.get_object()
    width, height = int(mask["/Width"]), int(mask["/Height"])
    data = mask.get_data()
    alpha = (
        Image.frombytes("L", (width, height), data)
        if len(data) == width * height
        else Image.open(BytesIO(data)).convert("L")
    )
    if alpha.size != image.size:
        alpha = alpha.resize(image.size, Image.Resampling.LANCZOS)
    image.putalpha(alpha)
    return image


def crop(image: Image.Image) -> Image.Image:
    alpha = image.getchannel("A")
    bounds = alpha.point(lambda value: 255 if value >= 8 else 0).getbbox()
    if bounds is None:
        raise ValueError("empty image")
    left, top, right, bottom = bounds
    padding = 6
    return image.crop(
        (
            max(0, left - padding),
            max(0, top - padding),
            min(image.width, right + padding),
            min(image.height, bottom + padding),
        )
    )


MODEL_IMAGE_INDEX: dict[str, int | None] = {
    "commonwealth": 7,
    "crown": 8,
    "empire": 7,
    "enlightened": 7,
    "imperium": -1,
    "sultanate": 7,
    "union": -1,
}


def model_image_index(slug: str, page_number: int, image_count: int) -> int | None:
    if slug == "imperium" and page_number in {49, 61}:
        # Munich and Valkyrie have newspaper placeholders in locked 4.01.
        return None
    if slug == "commonwealth" and page_number == 58:
        # Marena omits the first background layer in Commonwealth 4.01.
        return 6
    if slug in {"alliance", "imperium", "enlightened"}:
        # Alliance and Imperium model layers use a square-ish 435x422 source box,
        # while the absolute index moves when a page omits a decoration.
        return -1
    return MODEL_IMAGE_INDEX.get(slug)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdf", type=Path, help="PDF override; requires --faction.")
    parser.add_argument(
        "--faction",
        choices=(
            "alliance",
            "commonwealth",
            "crown",
            "empire",
            "enlightened",
            "imperium",
            "sultanate",
            "union",
        ),
        help="Update only one faction while preserving the existing image manifest.",
    )
    args = parser.parse_args()
    if args.pdf and not args.faction:
        parser.error("--pdf requires --faction")
    return args


def candidate(page: Any, slug: str, page_number: int) -> tuple[int, Image.Image] | None:
    index = model_image_index(slug, page_number, len(page.images))
    if index == -1:
        model_layers = [
            (candidate_index, image_file)
            for candidate_index, image_file in enumerate(page.images)
            if 250 <= int(image_file.indirect_reference.get_object().get("/Width", 0)) <= 600
            and 250 <= int(image_file.indirect_reference.get_object().get("/Height", 0)) <= 600
        ]
        if not model_layers:
            return None
        index = model_layers[0][0]
    if index is None or index >= len(page.images):
        return None
    try:
        image = crop(decoded_image(page.images[index]))
    except Exception:
        return None
    return index, image


def source_path(slug: str) -> Path:
    modern = ROOT / "tmp" / "pdfs" / "orbats" / f"{slug}.pdf"
    legacy = ROOT / "tmp" / "pdfs" / ("empire-4.01.pdf" if slug == "empire" else f"{slug}.pdf")
    return modern if modern.is_file() else legacy


def main() -> None:
    args = parse_args()
    source = json.loads(CARD_MANIFEST.read_text("utf-8"))
    if args.faction and IMAGE_MANIFEST.is_file():
        result: dict[str, Any] = json.loads(IMAGE_MANIFEST.read_text("utf-8"))
        result["sources"][args.faction] = source["sources"][args.faction]
    else:
        result = {"images": {}, "missing": {}, "sources": source["sources"]}
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for slug, cards in source["cards"].items():
        if args.faction and slug != args.faction:
            continue
        pdf = args.pdf or source_path(slug)
        if pdf.is_file():
            actual_hash = hashlib.sha256(pdf.read_bytes()).hexdigest()
            if actual_hash != source["sources"][slug]["sha256"]:
                raise ValueError(f"{slug}: PDF SHA-256 does not match the card manifest")
        reader = PdfReader(str(pdf)) if pdf.is_file() else None
        by_page: dict[int, list[str]] = {}
        for key, card_url in cards.items():
            page = int(re.search(r"/(\d+)\.webp$", card_url).group(1))
            by_page.setdefault(page, []).append(key)
        found: dict[str, str] = {}
        missing: list[str] = []
        for page_number, keys in sorted(by_page.items()):
            selection = candidate(reader.pages[page_number - 1], slug, page_number) if reader else None
            if selection is None:
                missing.extend(keys)
                continue
            image_index, image = selection
            path = OUTPUT / slug / f"{page_number}.webp"
            path.parent.mkdir(parents=True, exist_ok=True)
            image.save(path, "WEBP", lossless=True, method=6, exact=True)
            for key in keys:
                found[key] = {
                    "imageIndex": image_index,
                    "url": f"/ships/{slug}/{page_number}.webp",
                }
        if slug == "imperium" and (OUTPUT / slug / "munich.jpg").is_file():
            found["munichaerialdestroyer"] = {
                "imageIndex": -1,
                "url": "/ships/imperium/munich.jpg",
                "sourceUrl": "https://theninthfleet.co.uk/images/dystopian-wars/imperium/munich.jpg",
            }
            missing = [key for key in missing if key != "munichaerialdestroyer"]
        if slug == "imperium" and (OUTPUT / slug / "61.webp").is_file():
            found["valkyriehuntrotor"] = {
                "imageIndex": 8,
                "url": "/ships/imperium/61.webp",
                "sourceUrl": "https://www.warcradle.com/assets/warcradleGames/dystopianWars/factions/orbat/DW-ORBATS_Imperium_V4.01-Beta.pdf",
                "note": "Verified artwork retained: locked 4.01 contains a newspaper placeholder.",
            }
            missing = [key for key in missing if key != "valkyriehuntrotor"]
        result["images"][slug] = found
        result["missing"][slug] = sorted(missing)
        print(f"{slug}: {len(found)} images, {len(missing)} missing")
    IMAGE_MANIFEST.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", "utf-8")


if __name__ == "__main__":
    main()
