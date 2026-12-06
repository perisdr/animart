"""Prepare the local images for one AI Crossover from its supplied PNGs.

Creates the lossless optimized PNGs, quality-95 WebP downloads, 640 and 1280
previews and, optionally, the original-work comparison image. Updates the
catalogue entry (which must already exist) and both optimization audits.
Supplied files are read, never modified. Requires Pillow with WebP support.

  py scripts/prepare_images.py naruto-wheatfield-with-crows --series naruto \
      --png-1080 "Naruto X Wheatfield with Crows X 1080p.png" \
      --png-2160 "Naruto X Wheatfield with Crows X 2160p.png" \
      --remote-folder Naruto [--original-work wheatfield.jpg --original-work-name wheatfield-with-crows]

Upload the supplied PNGs unchanged to REMOTE_BASE/<remote-folder>/ yourself;
this script only links them as the Uncompressed downloads.
"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import quote

from PIL import Image, ImageChops, ImageOps

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
REMOTE_BASE = "https://media.casad.eu/animart/"
SIZES = {1080: (1920, 1080), 2160: (3840, 2160)}
PREVIEWS = {"preview": (640, 360), "medium": (1280, 720)}
SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def describe(path, image):
    return {"path": path.relative_to(PUBLIC).as_posix(), "width": image.width,
            "height": image.height, "bytes": path.stat().st_size}


def save_webp(image, destination, profile, quality=95):
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, "WEBP", quality=quality, method=6, **({"icc_profile": profile} if profile else {}))
    with Image.open(destination) as check:
        assert check.format == "WEBP" and check.size == image.size
        assert check.info.get("icc_profile") == profile, f"Colour profile lost: {destination}"
    return describe(destination, image)


def optimize_png(image, destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, "PNG", optimize=True, compress_level=9)
    with Image.open(destination) as check:
        assert check.mode == image.mode and check.size == image.size
        assert ImageChops.difference(image, check).getbbox() is None, f"Pixels changed: {destination}"
        assert check.info.get("icc_profile") == image.info.get("icc_profile"), f"Colour profile lost: {destination}"
    return describe(destination, image)


def replace(entries, key, value, items):
    return [entry for entry in entries if entry.get(key) != value] + items


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("id", help="existing catalogue ID")
    parser.add_argument("--series", required=True, help="lowercase folder under public/files/")
    parser.add_argument("--png-1080", type=Path, required=True)
    parser.add_argument("--png-2160", type=Path, required=True)
    parser.add_argument("--remote-folder", required=True, help="folder holding the uncompressed PNGs on the media host")
    parser.add_argument("--original-work", type=Path, help="reusable image of the original work")
    parser.add_argument("--original-work-name", help="lowercase slug for the original-work image")
    args = parser.parse_args()

    for value in (args.id, args.series) + ((args.original_work_name,) if args.original_work_name else ()):
        if not SLUG.match(value):
            parser.error(f"Use a lowercase, hyphenated slug: {value}")
    if bool(args.original_work) != bool(args.original_work_name):
        parser.error("--original-work and --original-work-name go together")

    catalogue = PUBLIC / "data/wallpapers.json"
    records = json.loads(catalogue.read_text(encoding="utf-8"))
    record = next((item for item in records if item["id"] == args.id), None)
    if record is None:
        parser.error(f"Add the catalogue entry for {args.id} before preparing its images")

    sources = {1080: args.png_1080, 2160: args.png_2160}
    images = {}
    for height, source in sources.items():
        image = Image.open(source)
        image.load()
        if image.format != "PNG" or image.size != SIZES[height]:
            parser.error(f"{source} must be a {SIZES[height][0]}×{SIZES[height][1]} PNG")
        images[height] = image

    files = PUBLIC / "files" / args.series
    crossovers = PUBLIC / "assets/images/crossovers"
    downloads, webp_outputs, png_audit = [], [], []
    for height, image in images.items():
        source = sources[height]
        stem = source.stem
        profile = image.info.get("icc_profile")
        png = optimize_png(image, files / f"{args.id}-{height}p.png")
        rgb = image if image.mode in ("RGB", "RGBA") else image.convert("RGB")
        webp = save_webp(rgb, files / f"{args.id}-{height}p.webp", profile)
        webp_outputs.append(webp)
        downloads += [
            dict(png, label=f"Optimized PNG {height}p", format="png", filename=f"{stem}.png"),
            dict(webp, label=f"Optimized WebP {height}p", format="webp", filename=f"{stem}.webp"),
            {"label": f"Uncompressed {height}p", "path": REMOTE_BASE + quote(f"{args.remote_folder}/{source.name}"),
             "width": image.width, "height": image.height, "bytes": source.stat().st_size, "format": "png"},
        ]
        png_audit.append({"source": f"{args.remote_folder}/{source.name}", "output": png["path"],
                          "sourceBytes": source.stat().st_size, "bytes": png["bytes"], "pixelIdentical": True})

    base = images[1080]
    profile = base.info.get("icc_profile")
    base = ImageOps.exif_transpose(base).convert("RGB")
    previews = {name: save_webp(base.resize(size, Image.Resampling.LANCZOS),
                                crossovers / f"{args.id}-{size[0]}.webp", profile)
                for name, size in PREVIEWS.items()}

    record["preview"] = previews["preview"]["path"]
    record["webImage"] = {"medium": previews["medium"],
                          "large": {key: webp_outputs[0][key] for key in ("path", "width", "height", "bytes")}}
    record["downloads"] = downloads

    if args.original_work:
        with Image.open(args.original_work) as opened:
            work_profile = opened.info.get("icc_profile")
            work = ImageOps.exif_transpose(opened).convert("RGB")
        work.thumbnail((640, 640), Image.Resampling.LANCZOS)  # Keeps the original proportions.
        result = save_webp(work, PUBLIC / "assets/images/originals" / f"{args.original_work_name}.webp", work_profile, 90)
        record["artwork"]["preview"] = result["path"]
        print(f"Original work: {result['path']} ({result['width']}×{result['height']}). Record its source and rights.")

    webp_audit_path = ROOT / "docs/image-optimization.json"
    png_audit_path = ROOT / "docs/png-optimization.json"
    webp_audit = replace(json.loads(webp_audit_path.read_text(encoding="utf-8")), "id", args.id, [{
        "id": args.id, "encoder": "Pillow WebP", "quality": 95,
        "outputs": [previews["preview"], previews["medium"], *webp_outputs]}])
    png_audit = [entry for entry in json.loads(png_audit_path.read_text(encoding="utf-8"))
                 if entry["output"] not in {item["output"] for item in png_audit}] + png_audit

    catalogue.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    webp_audit_path.write_text(json.dumps(webp_audit, indent=2) + "\n", encoding="utf-8")
    png_audit_path.write_text(json.dumps(png_audit, indent=2) + "\n", encoding="utf-8")
    for item in downloads:
        print(f"{item['label']:<22} {item['bytes']:>12,}  {item['path']}")
    print(f"Upload the supplied PNGs unchanged to {REMOTE_BASE}{args.remote_folder}/ before publishing.")


if __name__ == "__main__":
    main()
