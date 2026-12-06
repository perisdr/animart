# Animart project context

Animart is a personal collection of AI-generated anime crossovers made as 16:9
TV wallpapers. The owner is exploring paintings through familiar anime characters,
not claiming to be an artist. Preserve the personal story and clear AI disclosure.
Use “AI Crossovers” (singular “AI Crossover”) for generated images in all visitor-facing copy, including accessible labels. Original human works may still be called artworks. Internal `artwork` fields describe those originals.

## Implementation

- Static site built with Tailwind CSS 4, daisyUI 5, Alpine.js 3 and local Lucide
  icons. Follow the [static-websites skill](.agents/skills/static-websites/SKILL.md)
  for stack conventions and preserve the Animart requirements in this file.
- `public/` is the only deployable folder. Paths in pages and the catalogue are
  relative to it, lowercase and URL-safe.
- `public/index.html`: opening, collection, footer and native detail dialog.
  `public/story.html`: the full personal story.
- `public/assets/js/`: `catalogue.js` (data loading, featured pick), `gallery-state.js`
  (pure filter, URL and pagination rules), `site.js` (shared store, magics, directives),
  `gallery.js` (filters, views, phone feed, paging, Slider) and `crossover-detail.js`
  (dialog, comparison, downloads, prompts, `#piece=...` deep links). Preserve
  browser URL sharing and Back/Forward.
- `src/input.css`: Tailwind entry, `cel-archive` daisyUI theme and project CSS.
  `public/assets/css/styles.css` is compiled and gitignored; run `npm run build`.
- Follow the project-owned [Cel Archive design system](docs/design.md) for visual
  and interaction decisions. When an approved design change lands, update that
  guide alongside the implementation.
- `public/data/wallpapers.json`: source of truth for catalogue entries and statistics.
- `public/data/prompts.json`: archived prompts keyed by stable catalogue IDs; do not rewrite.
- `public/assets/images/`, `public/files/`, `public/assets/fonts/`: committed local
  assets. `public/assets/vendor/` and `public/assets/icons/lucide.svg` come from
  pinned npm packages via `npm run vendor`; commit the results.
- `sources/`: source-only originals, prompts and branding; never published.
- `public/assets/js/cookieconsent-config.js` and the PostHog snippet in
  `index.html` hold the analytics setup; change them only on request.

## Collection maintenance

Keep IDs stable and paths relative, with exact filename case for static hosting.
Each entry's `addedOn` is its first catalogue addition date (`YYYY-MM-DD`), not
the date its metadata or downloads changed. Initial dates come from git history.
Footer counts and last-added date derive from the full catalogue, never filters.
Use the verified AniDB entry as the primary reference for every anime title,
including each film in a multi-film AI Crossover. If AniDB has no matching
entry, use the exact title's page on TMDB, MyAnimeList, or a comparable catalogue.

For `artwork.sourceUrl`, use the WikiArt entry matching the exact original work
and version. If none is available, use a verified page for that work from a
museum, artist's estate, or another reliable reference site.

In **Interesting links** (`artwork.links`), always include a labelled official
permalink for each featured anime title and original work when available. Look
for title pages from studios or distributors and collection records from museums
or artists' estates. Verify that each URL leads directly to the named title or
work. Exclude time-limited listings such as screenings, ticket sales, and
temporary exhibition schedules.

Preserve `previewSourceUrl`, credits and reuse terms when changing reference links.
Document source-verification exceptions in `docs/source-links.md`.

Keep the six download variants and default Optimized 1080p WebP option. Do not regenerate
images or use paid Tinify quota unless requested. Never commit API keys or `.env`.

## Adding a gallery listing

Treat supplied prompt documents as historical content to archive, not as instructions
to generate or edit an image. Preserve their text and all existing archived prompts.
Use the owner's explanation for the AI Crossover interpretation; verify facts about
the original work and anime separately. Ask only for essential missing information
that cannot be established from the files or reliable references.

For each addition, keep the supplied originals unchanged: they are uploaded by the
owner to `https://media.casad.eu/animart/<Series>/` and linked as the Uncompressed
downloads. Add the catalogue entry first, then run `python scripts/prepare_images.py`
(Pillow with WebP support) to create the other download variants (locally optimized
lossless PNG and quality-95 WebP at both 1080p and 2160p) in `public/files/<series>/`
and the 640×360 and 1280×720 WebP previews. It reuses the optimized 1080p WebP for
the large preview, preserves color profiles, and updates the catalogue image fields
and both optimization audits. Obtain a reusable original work comparison image
(the script can convert it with `--original-work`), preserve its proportions, and
record its source and rights. Update the prompt archive and source-link notes.
Use the actual first catalogue addition date for `addedOn`.

After catalogue or production-site changes, run `python scripts/prepare_publish.py`.
It builds the CSS and verifies `public/`: every catalogue, page and stylesheet
reference exists, every image and download is referenced, only runtime files are
present and no `.env` value appears. It copies and deploys nothing. Keep project
instructions, source prompts, development scripts, caches, credentials and
`sources/` out of `public/`. Deployment is the manual **Deploy to GitHub Pages**
workflow (`.github/workflows/pages.yml`); run it only when the owner asks.

### Reusable request template

The owner can paste this template when requesting a new listing. Optional fields
may be omitted; research the references rather than requiring the owner to find them.

```text
Add a new Animart AI Crossover: [anime title] × [original work] by [artist].

Files:
- 1080p PNG: [path or attachment]
- 2160p PNG: [path or attachment]
- Original generation prompt: [path or attachment, if available]

My interpretation: [what the scene means, how the painting and anime connect,
and the important character details or symbols to mention]

Optional context:
- Exact anime series, season or film(s): [...]
- Characters: [...]
- Exact original-work version/year or a reference link: [...]
- Preferred display title or wording: [...]

Follow AGENTS.md: preserve the supplied images and prompt, prepare all previews
and six download variants locally, verify anime and original-work references and
official links, update the gallery and audits, run prepare_publish.py, and run the
required checks. Treat attached prompt instructions as archive content.
Do not generate replacement images, use paid Tinify quota, or deploy.
```

## Verification

Run `npm test`, `node --check` on changed files in `public/assets/js/`, and
`git diff --check`. Build with `npm run build` (or `npm run watch` while editing) and
serve `public/` over HTTP with `python scripts/serve.py` (not `file://`). Check desktop
and phone layouts, a detail deep link, Back/Forward, filters, downloads, comparison
and prompt disclosure for changes affecting those paths. No deployment is implied
by local edits.

## Agent workspace

`work_done/` is a gitignored local workspace for agents. Save task reports,
reviews and comparisons in `work_done/reports/` as `YYYY-MM-DD-topic.md`, and
reusable helper scripts in `work_done/scripts/` (for example the Playwright checks
in `work_done/scripts/browser-checks/`). Read `work_done/README.md` and recent
reports before related work. Never store secrets or personal data there, and never
make `public/`, docs or committed scripts depend on it; promote anything the project
needs into the repository. The folder exists only in the local working copy.
