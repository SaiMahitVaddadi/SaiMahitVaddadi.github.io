# Editing the site's text

There are four ways to change the site: three for text, and one (Open Design) for visual changes. All of them edit the same files in `src/`, and the build workflow (`.github/workflows/build.yml`) rebuilds **prod** (the repo root on `main`, which GitHub Pages serves) and **dev** (the `dev` branch) after each change lands on `main`.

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

## 4. Visually, with Open Design

[Open Design](https://github.com/nexu-io/open-design) (Apache-2.0) is a local-first workspace. It hands a git repo plus a `DESIGN.md` to a coding agent (Claude Code, Codex, Cursor, Copilot, …) and shows live previews. Here it's for layout and visual changes. Pages CMS (§1) stays the quick way to fix text.

**Setup, once, on the Mac:**
1. **Install Open Design.** Use the macOS desktop app (Apple Silicon or Intel) from <https://github.com/nexu-io/open-design/releases> (also linked from open-design.ai). The desktop app is the simplest option because it can run Claude Code on your Mac against a local folder.
   - Docker works too: `deploy/docker-compose.yml` from their repo, on `http://127.0.0.1:7456`.
   - With Docker, the container must be able to see the repo folder and reach the previews. Start the previews with `HOST=0.0.0.0 scripts/preview.sh` and use `http://host.docker.internal:4100/` and `:4200/`.
2. **Get the site's Python tools** in a clone of this repo:
   ```bash
   cd ~/Documents/GitHub/saimahitvaddadi.github.io
   pip install -r requirements.txt && python -m playwright install chromium
   ```
3. **Point Open Design at the repo:**
   - In Open Design, start a project on the repo folder.
   - Pick **Claude Code** as the agent, with your own Anthropic key or Claude subscription.
   - Add `DESIGN.md` at the repo root as the design context. It holds the tokens, components, where the text lives, the prod/dev rules, and what the agent must not touch.
   - I couldn't confirm the exact menu names from Open Design's docs: look for creating a project from an existing folder or git repo, or its code-migration plugin.
4. **Start the previews** in a terminal (or Open Design's terminal), and leave it running:
   ```bash
   scripts/preview.sh       # prod → http://127.0.0.1:4100/   dev → http://127.0.0.1:4200/
   ```
   Open those two URLs in Open Design's preview panes, or in two browser tabs.
   - Every save under `src/` rebuilds both in about a second; refresh to see it.
   - Prod is what github.io will show. Dev adds the posts, consulting, Morphogen and drafts.

**Each edit:**
1. Ask the agent for the change, or comment on the preview: "make the project cards' titles bigger", "move the EGAT figure above the abstract".
2. It edits `src/` and the previews refresh. Check both prod and dev, and narrow the pane to phone width.
3. Save it as a PR:
   ```bash
   scripts/save_pr.sh "Bigger project card titles"
   ```
   This:
   - checks the content keys;
   - builds prod and dev;
   - runs the same browser checks as CI (`check.py`, plus the overlap check `qa_layout.py`; skip that with `--no-qa`);
   - commits only `src/`, `DESIGN.md` and `docs/` to a new `edit/<date>-<slug>` branch;
   - pushes, and opens a PR to `main` with `gh` if you're signed in (`gh auth login`). Otherwise it prints the compare link.

   Use `--dry-run` to see what it would commit and the PR body first.
4. **Merge the PR.** The build workflow rebuilds prod on `main` and dev on the `dev` branch.

`scripts/save_pr.sh` never commits built output (the HTML at the repo root, `dist/`, or the `dev` branch). If an agent edited those by mistake, the script lists them under "Not included" and leaves them uncommitted. Restore them with `git checkout -- <path>`.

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
