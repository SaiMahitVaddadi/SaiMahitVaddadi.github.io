# Editing the site's text

There are three ways to change the words on the site. All of them edit the same files in `src/`, and the build workflow (`.github/workflows/build.yml`) rebuilds **prod** (the repo root on `main`, which GitHub Pages serves) and **dev** (the `dev` branch) after each change lands on `main`.

| Where the text lives | What it is |
|---|---|
| `src/posts/*.md` | the blog series. JSON front matter plus an HTML body. `status: draft` means dev only. |
| `src/content/pages/<Page>.json` | every text block of the design-canvas pages: Home, About, Projects, Papers, CV, project pages and consulting, 594 blocks in all. |
| `src/content/site.json` | name, description, email, LinkedIn, GitHub, and the Writing thread labels and blurbs. |
| `src/content/writing.json` | the Writing page intro, used for both the prod overview and the dev index. |

Text fields hold HTML. Keep tags like `<em>` and `<a href="…">`, and entities like `&amp;`, as they are.

## 1. In a browser: Pages CMS

[Pages CMS](https://pagescms.org) ([GitHub](https://github.com/pages-cms/pages-cms), MIT) is a free, hosted, Git-based editor. It reads `.pages.yml`, shows each file as a form, and every **Save** is a commit to the branch you picked.

**Setup, once:**
1. Go to <https://app.pagescms.org> and click **Sign in with GitHub**.
2. When it asks, **install the Pages CMS GitHub App** on `SaiMahitVaddadi/saimahitvaddadi.github.io` only, so it can commit.
3. Open the repo in Pages CMS and pick the `main` branch. The sidebar shows **Posts**, **Page copy**, **Site** and **Writing page**.

**Each edit:** change the text, click **Save**, and the Action rebuilds prod and dev in about 3 minutes (see the **Actions** tab). To try things first, pick a different branch in Pages CMS and open a PR into `main`. The build runs only on `main`.

Posts appear on prod only once `src/site.json → prod.posts` is `true`. Until then every post is dev only, whatever its `status`.

## 2. From the Design canvas: `scripts/canvas_sync.py`

The site's pages began as the "Site Refresh — v3 design" canvas artboards and have since been adjusted for the site, so artboards are never copied over. Only text moves.

1. Edit the text on the canvas artboards.
2. Ask Claude to **"sync canvas to site"**. It exports the artboards (one `<Page>.dc.html` each) and runs:
   ```bash
   python scripts/canvas_sync.py --canvas canvas_export/            # report: canvas_sync.md
   python scripts/canvas_sync.py --canvas canvas_export/ --apply    # write the text edits
   ```
3. The report sorts each page's blocks into three groups:
   - **changed text** is applied by `--apply`;
   - **only on canvas** (new sections) is listed for layout work;
   - **only on site** (site-only additions, or blocks removed on the canvas) is listed.
4. The text edits go up as a PR. Merge it, and the Action rebuilds. The first run is in `docs/canvas-sync-report.md`.

## 3. By hand or with Claude

Edit the same files, then run `python scripts/content.py check`, which checks that every key on a page has a content entry. Open a PR.

## How it works

- `scripts/content.py extract` gave every text block in `src/pages/*.dc.html` a stable key (`data-t="About.004"`) and wrote its text into `src/content/pages/About.json`.
- The build puts each block's text back and strips the keys, so unchanged content builds byte-identically. This was checked against the pre-change build for both targets.
- **New text on a canvas page** (for example a new section) needs `python scripts/content.py extract` after the page file changes. That adds keys only for blocks without one and keeps existing text.
- **Not covered by the forms:**
  - text inside page scripts (`<script type="text/x-dc">`) and inside SVG;
  - `alt`, `title` and `aria-label` attributes;
  - the post and footer templates.

  Edit those in the files.

## Tool scan (December 2026)

Need: a static site on GitHub Pages, built by Python, with no server of our own, edited by one person from a browser.

| Tool | What it is | Fit |
|---|---|---|
| **Pages CMS** (MIT) | Hosted Git CMS for GitHub repos. Configured in `.pages.yml`; supports JSON and JSON front matter, `merge` keeps unknown keys, code fields for HTML. | **Picked.** Nothing to host; it reads our existing JSON front-matter posts and JSON content as they are. |
| Sveltia CMS (MIT) | Modern Decap-compatible CMS, served from the repo at `/admin/`; signs in with a GitHub token or a small auth worker. | Good runner-up: self-hosted UI, but the admin page goes into the public site and needs a token or an OAuth worker. |
| Decap CMS (ex-Netlify CMS, MIT) | The classic Git CMS. | Needs an OAuth server (Netlify or a Cloudflare/Vercel function) for GitHub sign-in on GitHub Pages; the editor is dated. |
| TinaCMS (Apache-2.0) | Visual, inline editing. | Wants Tina Cloud or a self-hosted backend and a JS framework (Next/Astro); not a fit for a Python build. |
| Keystatic (MIT) | Git CMS from Thinkmill. | Built around Astro/Next/Remix apps; GitHub mode needs an app server. |
| Front Matter CMS (MIT) | CMS inside VS Code. | Fine on a laptop, but not a browser frontend. |
| Builder.io, Plasmic, Figma/Penpot-to-code | Visual page builders and design-to-code. | They own the rendering or the hosting, or generate code once. Not a text sync for a canvas-designed static site. Covered instead by `scripts/canvas_sync.py`. |
| GitHub Actions (`actions/checkout`, `actions/setup-python`, a push back to `main`/`dev`) | CI build and deploy. | Used. Pages stays on "deploy from branch", so nothing in the Pages settings changes. |
| Dev preview hosting: Cloudflare Pages or Netlify from the `dev` branch, or a second Pages repo | A public URL for dev. | Possible later. A public preview of dev would publish drafts and consulting, so dev stays a branch plus the private Claude artifact. |
