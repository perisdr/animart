"""Build the CSS and verify that public/ is ready to upload. Copies and deploys nothing.

Checks that every catalogue, page and stylesheet reference exists, that images
and downloads are all referenced, that only runtime files are present, and that
no value from a local .env file appears in the published files.

  py scripts/prepare_publish.py [--skip-build]
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
TOP_LEVEL = {".nojekyll", "CNAME", "favicon.svg", "index.html", "story.html",
             "data/wallpapers.json", "data/prompts.json"}
RUNTIME_DIRS = ("assets/css/", "assets/js/", "assets/vendor/", "assets/icons/", "assets/fonts/")
CONTENT_DIRS = ("assets/images/", "files/")
RUNTIME_TYPES = {".css", ".js", ".svg", ".ttf", ".woff2", ".txt", ".md", ""}
PAGE_REFERENCE = re.compile(r'(?<![:\w-])(?:src|href|srcset)="([^"#?]+)')
CSS_REFERENCE = re.compile(r"url\(['\"]?([^'\")?#]+)")


def build():
    npm = shutil.which("npm")
    if not npm:
        sys.exit("npm was not found; install Node.js and run npm ci first.")
    subprocess.run([npm, "run", "build"], cwd=ROOT, check=True)


def local(path):
    return path and not re.match(r"^(?:[a-z]+:|//|#)", path)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--skip-build", action="store_true", help="verify the existing compiled CSS")
    args = parser.parse_args()
    if not args.skip_build:
        build()

    problems = []
    present = {path.relative_to(PUBLIC).as_posix(): path for path in PUBLIC.rglob("*") if path.is_file()}
    referenced = {}

    def reference(relative, origin):
        relative = unquote(relative)
        target = (PUBLIC / relative).resolve()
        if not target.is_relative_to(PUBLIC.resolve()):
            problems.append(f"{origin} points outside public/: {relative}")
            return
        referenced.setdefault(target.relative_to(PUBLIC.resolve()).as_posix(), origin)

    records = json.loads((PUBLIC / "data/wallpapers.json").read_text(encoding="utf-8"))
    ids = [record["id"] for record in records]
    if len(ids) != len(set(ids)):
        problems.append("Duplicate catalogue IDs")
    prompts = json.loads((PUBLIC / "data/prompts.json").read_text(encoding="utf-8"))
    for record in records:
        origin = f"catalogue entry {record['id']}"
        reference(record["preview"], origin)
        if record["artwork"].get("preview"):
            reference(record["artwork"]["preview"], origin)
        for image in record.get("webImage", {}).values():
            reference(image["path"], origin)
        downloads = record["downloads"]
        if len(downloads) != 6 or not any(item["label"] == "Optimized WebP 1080p" for item in downloads):
            problems.append(f"{origin} needs six downloads including Optimized WebP 1080p")
        for item in downloads:
            if local(item["path"]):
                reference(item["path"], origin)
        if record["id"] not in prompts:
            print(f"Note: no archived prompt for {record['id']}")

    for page in ("index.html", "story.html"):
        text = (PUBLIC / page).read_text(encoding="utf-8")
        for value in PAGE_REFERENCE.findall(text):
            for candidate in value.split(","):
                path = candidate.strip().split(" ")[0]
                if local(path) and path not in ("./", ""):
                    reference(path, page)
    css = PUBLIC / "assets/css/styles.css"
    if not css.is_file() or css.stat().st_size < 1000:
        problems.append("assets/css/styles.css is missing; run npm run build")
    else:
        for path in CSS_REFERENCE.findall(css.read_text(encoding="utf-8")):
            if local(unquote(path)):
                reference((Path("assets/css") / path).as_posix(), "styles.css")

    for relative, origin in sorted(referenced.items()):
        if relative not in present:
            problems.append(f"Missing file referenced by {origin}: {relative}")
        elif relative != relative.lower() and relative.startswith(CONTENT_DIRS):
            problems.append(f"Use a lowercase path: {relative}")

    for relative, path in sorted(present.items()):
        if relative in TOP_LEVEL:
            continue
        if relative.startswith(RUNTIME_DIRS):
            if path.suffix.lower() not in RUNTIME_TYPES:
                problems.append(f"Unexpected runtime file type: {relative}")
        elif relative.startswith(CONTENT_DIRS):
            if relative not in referenced:
                problems.append(f"Unreferenced image or download: {relative}")
        else:
            problems.append(f"Unexpected file in public/: {relative}")

    env = ROOT / ".env"
    if env.is_file():
        secrets = [line.split("=", 1)[1].strip().strip("'\"") for line in env.read_text(encoding="utf-8").splitlines()
                   if "=" in line and not line.lstrip().startswith("#")]
        secrets = [value for value in secrets if len(value) >= 8]
        for relative, path in present.items():
            if path.suffix.lower() in {".html", ".js", ".css", ".json", ".svg", ".txt", ".md", ""}:
                text = path.read_text(encoding="utf-8", errors="ignore")
                if any(secret in text for secret in secrets):
                    problems.append(f"A value from .env appears in {relative}")

    if problems:
        print("public/ is not ready:", *problems, sep="\n- ")
        sys.exit(1)
    size = sum(path.stat().st_size for path in present.values())
    print(f"Verified {len(present)} files ({size / 1_048_576:.1f} MiB) for {len(records)} AI Crossovers in public/.")
    print("Upload public/ only. No deployment performed.")


if __name__ == "__main__":
    main()
