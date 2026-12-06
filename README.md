# Animart

AI-generated anime crossovers inspired by well-known artworks, made as TV wallpapers.

## Status

**Beta** — functional, in UI/UX review.

The gallery uses the Cel Archive design ([docs/design.md](docs/design.md)), with
Fraunces and Source Sans 3, lavender surfaces, plum text, and navy and vermilion
paired titles. It is built with Tailwind CSS 4, daisyUI 5, Alpine.js 3 and local
Lucide icons. Desktop offers Grid, Slider, and List; mobile uses one image-first
feed. AI Crossover details include comparisons, generation prompts, direct
downloads, and shareable links. Each entry offers Optimized PNG, Optimized WebP,
and Uncompressed PNG at 1920 × 1080 and 3840 × 2160; the default download is
Optimized WebP 1080p.

## Structure

- `public/`: the complete website and the only folder that is deployed.
  - `index.html`, `story.html`, `favicon.svg`, `CNAME`.
  - `data/wallpapers.json`: catalogue and per-image source metadata.
  - `data/prompts.json`: original prompt text keyed by catalogue ID, with provenance notes.
  - `assets/css/styles.css`: compiled by Tailwind (gitignored).
  - `assets/js/`: Alpine components and vanilla utilities.
  - `assets/vendor/`: pinned Alpine.js and CookieConsent builds with their licences.
  - `assets/icons/lucide.svg`: the Lucide icon sprite used by the interface.
  - `assets/fonts/`: Fraunces and Source Sans 3 with their SIL OFL licences.
  - `assets/images/`: previews, original-work images, story screenshots and branding.
  - `files/<series>/`: optimized PNG and WebP downloads.
- `src/input.css`: Tailwind entry, daisyUI theme and project CSS.
- `sources/`: source-only originals, prompts and branding; never published.
- `scripts/`: local preview, image preparation, publish checks, vendoring and tests.
- `docs/`: design system, source-link notes, image audits and publishing notes.

## Local preview

Requires Node.js 22 or later and Python 3.

```sh
npm ci
npm run build        # or: npm run watch
python scripts/serve.py
```

Open `http://127.0.0.1:8000/`. The preview server serves `public/` with caching
disabled. Opening pages with `file://` is not supported. Run `npm test` for the
catalogue, URL and pagination tests.

`npm run vendor` copies the pinned Alpine.js build and Lucide licence from
`node_modules` into `public/assets/vendor/` and regenerates the icon sprite.
Commit its output after changing those package versions or the icon list.

## Images

Supplied PNG originals are hosted unchanged on `media.casad.eu` and linked as the
Uncompressed downloads. For a new entry, add its catalogue record, then run:

```sh
python scripts/prepare_images.py <id> --series <series> \
  --png-1080 "<Name> X 1080p.png" --png-2160 "<Name> X 2160p.png" \
  --remote-folder <Folder> [--original-work <image> --original-work-name <slug>]
```

It requires Pillow with WebP support and no API key. It writes lossless optimized
PNGs (`optimize=True`, `compress_level=9`, pixels verified) and Pillow WebP Q95
(method 6) downloads to `public/files/<series>/`, Lanczos-resized 640 × 360 and
1280 × 720 previews, and an optional original-work image fitted within 640 × 640.
Embedded ICC profiles are preserved. The catalogue image fields and the audits in
`docs/image-optimization.json` and `docs/png-optimization.json` are updated. Existing
images are never regenerated.

## Editing the collection

Add an entry in `public/data/wallpapers.json`, retaining the existing field structure.
Every entry needs a unique stable `id`, an anime, an artwork, a preview path, and
download variants. Keep paths relative to `public/`, lowercase and URL-safe.
Filters populate automatically from the catalogue.
For a multi-film AI Crossover, use `anime.name` for its listing name and
`anime.films` for its inspirations. Each film has a canonical `title` and a
reference `url`. Use the same title for a single-film listing so both appear
under one Anime filter. Search also includes `anime.creator`, film titles,
aliases, descriptions, and tags.

Record artwork credits, source URLs, and image reuse terms alongside each entry.

The URL retains filter selections; each artwork has a `#piece=...` link.
Copy the browser URL to share a detail view. Localhost links are only useful on
the computer running the preview server.

## Generation prompts

`public/data/prompts.json` preserves prompts 1–12 from `docs/anime_art_crossover_prompts.md`.
Each AI Crossover opens with a three-line fading prompt preview; View more reveals the full prompt and copy control. Section 8 is identified as the original
generation prompt for the corrected Tanjiro wave; the correction prompt is not in the
archive. Section 13 is an unused future-generation rewrite and is excluded.

## Publication

Source repository: https://github.com/perisdr/animart

Run `python scripts/prepare_publish.py` to build and verify `public/`. Deployment is
the manually triggered **Deploy to GitHub Pages** workflow; see [docs/publishing.md](docs/publishing.md).

No blanket image licence is granted by this repository. Code licensing and image
attribution will be documented separately before publication.

## Collection dates and references

Set `addedOn` (YYYY-MM-DD) when adding a new crossover; preserve it during edits.
The footer derives its last-added date and piece, original-artist and anime counts
from the entire catalogue. Initial dates use the first catalogue commit, 1 November 2026.

Use verified WikiArt references in `artwork.sourceUrl` and labelled `{label, url}`
entries in `artwork.links` for Interesting links. Keep image provenance in
`previewSourceUrl`. See `docs/source-links.md` for verification and the Monet exception.

## Release identification

The footer shows the build ID from `SITE_BUILD` in `public/assets/js/site.js`.
Update it to `YYYY.MM.N` for each release. Asset URLs carry no version query, so
browsers revalidate changed files through normal HTTP caching.