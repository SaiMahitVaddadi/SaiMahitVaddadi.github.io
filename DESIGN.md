# Design System: Mahit Vaddadi — personal site (v3)

> Category: Personal & Research Portfolio
> A lab-notebook look for an AI/ML engineer and computational chemist: pale teal paper, dark ink, one amber highlighter, molecular line art that moves.

This file is the brand contract and editing guide for anyone, human or coding agent (Open Design, Claude Code, Codex, …), changing `saimahitvaddadi.github.io`. The tokens come from the "Site Refresh — v3 design" canvas and live in `src/assets/site.css`. Keep this file and that CSS in step.

## 1. Visual Theme & Atmosphere

- **Look:** a research notebook, not a startup landing page. Calm pale-teal ground (`#EEF8F8`), near-black teal ink (`#122323`), generous whitespace, and a single warm accent: amber, used like a highlighter on key phrases and as the "dev build" signal.
- **Imagery:** drawn, not photographed. Reactions, graphs and molecules appear as thin-stroke SVG line art and as interactive data figures (rxfig). The figures are where the colour and motion live; the chrome stays quiet.
- **Voice:** first person, plain and specific. Numbers come from the actual results (see §8). No hype words, no stock photos, no emoji in body text.
- **Two moods on one system:**
  - the main site: light, editorial;
  - the consulting hub (dev only): dark ground `#0A1919` / `#0F1D1D` / `#152A2A`, text `#E3F0F0` / `#A9BDBD`, accent `#5FD8CC` plus amber.

## 2. Color Palette & Roles

Defined as CSS custom properties on `:root` in `src/assets/site.css`. The canvas pages (`src/pages/*.dc.html`) also use these values inline.

| Token | Hex | Role |
|---|---|---|
| `--bg` | `#EEF8F8` | page background |
| `--bg-2` | `#DFEDED` | bands, code background, quiet fills |
| `--paper` | `#FFFFFF` | cards, figure panels |
| `--ink` | `#122323` | text, dark fills, dark buttons |
| `--muted` | `#4D5F5F` | secondary text, metadata |
| `--rule` | `#C5D5D5` | hairlines, borders, dividers |
| `--accent` | `#007273` | links, primary actions, chart series 1 |
| `--accent-2` | `#4D9C9C` | secondary series, hover tints |
| `--amber` | `#F6B84D` | highlighter marks, dev bar, active chips |
| `--amber-ink` | `#AF7100` | focus ring, amber text on light |
| `--rust` | `#B33A1A` | warnings, "wrong" in figures (e.g. wrong maps) |
| `--gold` | `#915B00` | secondary warm series |
| `--graph-line` | `#0072730d` | graph-paper grid on heroes |

**Rules**
- **Text contrast:** body text is `--ink` on `--bg` or `--paper`; muted text never goes below `--muted` on light grounds.
- **Amber:** a highlight (`linear-gradient(transparent 58%, #F6B84D 58%, #F6B84D 92%, transparent 92%)` behind a phrase), a 3–18 px bar, or a fill behind dark text. It is never a text colour on light grounds; use `--amber-ink` for that.
- **Rust and green:** they carry meaning in figures (wrong vs right). Don't use them as decoration.

## 3. Typography Rules

All fonts are self-hosted from `src/assets/fonts/` (OFL; licences beside them). Add no font CDNs.

| Role | Family | Typical use |
|---|---|---|
| Display | **Bricolage Grotesque** (variable opsz, 200–800) | headings, nav, buttons, card titles: `760 clamp(34px,4.4vw,52px)/1.04` for page H1, `700 26px/1.2` for H2, `600 15px` for UI |
| Body | **STIX Two Text** (400–700, italic) | paragraphs: `17.5px/1.6` in posts, `20px/1.5` for decks/ledes |
| Mono | **IBM Plex Mono** (400, 500) | metadata, labels, chips, eyebrows, code: `500 12–13.5px` |

- **Headings:** tight tracking (`-.015em` to `-.03em`); never all caps.
- **Mono labels:** may use uppercase with `letter-spacing:.06em` (for example "DEV BUILD", section eyebrows like "§ / Writing").
- **Body:** measure about 640–760 px for reading columns.

## 4. Component Stylings

- **Nav:** a row of `600 15px` Bricolage links in `--ink`, no underline; the current page is underlined with an amber bar.
- **Chips and pills:** `border-radius:999px` (the most common radius on the site), `padding:3px 10px` or `8px 14px`, mono `500 12.5px`. Filters (Writing threads) toggle between outline (`1px solid --rule`) and filled (`--ink` background, `--bg` text).
- **Cards:** `--paper` on `--bg`, `border-radius:16px` (large) or `10px` (small), `1px solid --rule` or none, padding `26px` / `14px 16px 16px`. Hover lifts with a border-colour change to `--accent`, not a big shadow.
- **Buttons:**
  - primary: `--ink` fill, `--bg` text, radius `10px` or `999px`, hover fill `--accent`;
  - secondary: outline `--rule`, text `--ink`.
- **Dev bar:** a sticky amber strip (`.devbar`) at the top of dev-only pages ("DRAFT · dev build"). It exists only in the dev target; never add it to prod pages.
- **Figures (rxfig):** `<figure class="rxf" data-rxfig="fig/x.json">` drawn by `src/assets/blog/rxfig.js` from a JSON spec. The available kinds are:
  - dumbbell, bars, slope, scatter (with `views`/`viewAxes` selectors), histogram, heatmap, strip, band, box, flow, grouped dots, multi-panel, reaction panel.

  Every figure has a replay button, a "Data behind this figure" table and a PNG fallback in `<noscript>`. Mapper colours match InteractiveRxn.
- **Icons:** 24×24 stroke icons, about 1.6 px stroke, `currentColor`, defined in `src/icons.json`. One per post and per thread.
- **Line-art motifs:** inline SVG with the motion classes in §6 (`.m-flow`, `.m-draw`, `.m-pulse`, …).

## 5. Spacing & Layout

- **Content width:** `max-width:1180px` for page containers, centred, side padding `32px` (desktop) / `20px` (phone). Reading columns `680–760px`.
- **Post layout:** `.v3-main` is a flex row: article (`flex:999 1 640px`) plus a sticky aside (`flex:1 1 280px`) that unsticks below 980 px.
- **Rhythm:** sections `48–88px` apart; card grids gap `16–24px`; paragraph spacing `16px`.
- **Breakpoints checked:** 1440, 1280, 768 and 390 px. `scripts/qa_layout.py` fails the build on overlaps, cut-off text or horizontal scroll at any of them. Use `min-width:0` on flex/grid children and `minmax(0,1fr)` in grids; that has fixed most overflow bugs here.
- **Graph-paper hero:** an 8 px grid in `--graph-line` behind hero blocks.

## 6. Motion

- **Vocabulary** (in `src/assets/site.css` and `src/templates/partials/motion.css`):
  - `m-spin`, `m-spin-fast`, `m-spinr` (slow rotations of molecular rings);
  - `m-flow` (dashed stroke flowing along a path);
  - `m-draw` (stroke draws on);
  - `m-bob`, `m-pulse`, `m-breathe` (gentle idle life);
  - `m-rise` (fade-up on entry).
- **Figures:** they animate once when scrolled into view and have a replay button.
- **Reduced motion:** always honour `prefers-reduced-motion: reduce`. Every motion class has a reduced-motion rule that stops it and shows the finished state. New motion must do the same.
- **Pace:** motion explains (bars grow from one measure to another, arrows push one at a time); nothing loops faster than about 2 s. No parallax and no scroll-jacking.

## 7. Content Model (where the words live)

Edit text only in these source files. The pages are built from them.

| File | Holds |
|---|---|
| `src/content/pages/<Page>.json` | every text block of a canvas page (Home, About, Main = Projects, Egat, Rgd1, ModelGateway, InteractiveRxn, Papers, Cv, Colophon, Consult*). Each block is `{"key": "Home.002", "where": "p", "text": "…HTML…"}`. The key matches a `data-t="Home.002"` attribute in `src/pages/<Page>.dc.html`. |
| `src/content/site.json` | name, description, email, LinkedIn, GitHub, Writing thread labels and blurbs |
| `src/content/writing.json` | Writing page intro (prod overview and dev index) |
| `src/posts/NN-slug.md` | blog posts: JSON front matter between `---` lines (title, slug, order, date, read_minutes, thread, icon, hero, `status: published / draft`, series, description, dek_html, blurb), then an HTML body |
| `src/posts/figures/<slug>/fig/*.json` | rxfig figure specs (plus PNG fallbacks) |
| `src/pages/*.dc.html` | page layout and markup, exported from the design canvas, with `data-t` keys on text |
| `src/templates/*.html` | Jinja2 templates for posts, the Writing index and the page shell |
| `src/site.json` | routes and the prod/dev rules (§8); not copy |

- **Text fields hold HTML.** Keep tags (`<em>`, `<a href="…">`, `<span style="…">` highlighter marks) and entities (`&amp;`) intact.
- **Numbers in posts come from results files.** Don't round, restate or "improve" a number without the source; ask instead.
- **Keys:** if you add a text element to a page, give it a new `data-t` key and run `python scripts/content.py check`. That check fails if any key lacks a content entry or vice versa.

## 8. Prod vs Dev

One source, two builds (`python scripts/build.py --target prod|dev`). The rules live in `src/site.json` (`dev_only` and `prod`):

| | prod — github.io (`main`, repo root) | dev — `dev` branch / private artifact |
|---|---|---|
| Writing | overview only (topics, no post list) | full index, all posts |
| Posts | none built; `/blog/<slug>/` redirects to `/blog/` | all, including `status: draft` |
| Consulting | not built; `/consulting/*` redirects home | full hub with the amber dev bar |
| Morphogen / colophon | removed | present |
| InteractiveRxn | public, licence-filtered copy at `/interactiverxn/` | full app at `/interactiverxn/` |

- **Changing the split:** to publish posts on prod, set `prod.posts` to `true` in `src/site.json`. That's a decision for Mahit, not an edit to make on your own.
- **Marking one target in markup:** use `data-dev-only` or `data-prod-only` on an element.

## 9. Rules for Agents

**Do**
- Edit `src/` (content JSON, posts, page markup, templates, `src/assets/*`), and `DESIGN.md` or `docs/` when the system itself changes.
- Use the tokens in §2–§6, and match an existing component before inventing one.
- Preview with `scripts/preview.sh`, and check both prod (:4100) and dev (:4200) at desktop and phone width.
- Save with `scripts/save_pr.sh "what changed"`. It runs the checks and opens a PR to `main`.

**Don't**
- Edit built output: the HTML at the repo root (`index.html`, `about/`, `blog/`, `projects/`, …), anything in `dist/`, or the `dev` branch. CI regenerates them, and your edits would be overwritten.
- Hand-edit `/interactiverxn/`. It's a build of a separate project (InteractiveRxn) synced in by script.
- Rename, remove or reuse `data-t` keys, or change slugs. Slugs are URLs.
- Change routes, redirects (`_redirects`, `src/site.json` routes, `redirect_hidden`), the prod/dev split or `prod.posts` without asking.
- Add third-party scripts, fonts, trackers or CDNs. The site makes no third-party requests at runtime.
- Push to `main` directly. Every change goes through a PR.

## 10. Commands

```bash
pip install -r requirements.txt && python -m playwright install chromium   # once

scripts/preview.sh                       # live prod (:4100) + dev (:4200), rebuilds on save
python scripts/content.py check          # data-t keys ↔ content entries
python scripts/build.py --target prod    # or --target dev → dist/<target>
python scripts/prerender.py dist/prod && python scripts/check.py dist/prod --old-urls scripts/old-urls.txt
python scripts/qa_layout.py dist/prod    # overlaps and cut-offs at 1440/1280/768/390 px
scripts/save_pr.sh "message"             # checks, branch edit/<date>-<slug>, commit src/ only, push, open PR
scripts/save_pr.sh --dry-run "message"   # show what would be committed and the PR body
```

After a PR merges, `.github/workflows/build.yml` rebuilds prod at the repo root on `main` and dev on the `dev` branch.
