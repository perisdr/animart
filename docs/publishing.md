# GitHub Pages publishing

Public source repository: https://github.com/perisdr/animart
Custom domain: `animart.casad.eu` (`public/CNAME`), so the site is served from `/`.
All page, script and catalogue URLs are relative, so a project path such as
`/animart/` would also work.

## What is published

Only `public/` is uploaded. It contains the pages, the catalogue and prompt data,
compiled CSS, scripts, pinned vendor files with their licences, fonts, images and
the optimized downloads. Uncompressed PNG originals are linked from
`media.casad.eu` rather than published. Documentation, `src/`, `sources/`,
`scripts/`, `node_modules/`, `.env` and other tooling stay outside the artifact.

## Before a release

```sh
npm ci
npm test
python scripts/prepare_publish.py
```

`prepare_publish.py` runs `npm run build`, then checks that every catalogue, page
and stylesheet reference exists in `public/`, that every image and download is
referenced, that only runtime files are present, and that no `.env` value appears in
the published files. It reports the artifact size and copies or deploys nothing.
The retired `publish/` folder is no longer used and can be deleted locally.

## Deploying

`.github/workflows/pages.yml` (**Deploy to GitHub Pages**) runs only when started
manually from the Actions tab (`workflow_dispatch`). It installs the locked npm
packages, confirms `npm run vendor` reproduces the committed vendor files, runs the
tests, builds and verifies `public/`, and deploys it with the official Pages actions.

One-time setup: in **Settings → Pages**, set **Source** to **GitHub Actions**. The
repository previously used branch-based (legacy) Pages from `main` at `/`. That mode
would publish the repository root, which no longer contains the site, so switch
the source before merging this layout into `main`, then run the workflow. Keep the
custom domain and HTTPS settings.

## Rights and limits

Before publication, review the per-image rights notes in the catalogue, especially
the non-free Son of Man reference and the jurisdiction-specific Nighthawks reference.
Their source licences must not be treated as a blanket licence covering this gallery.

Pages limits published sites to 1 GB, with a soft 100 GB/month bandwidth limit.
`prepare_publish.py` prints the current artifact size; reassess image hosting as
the collection grows. Do not regenerate images on deployment; commit generated outputs.

Sources:
- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits