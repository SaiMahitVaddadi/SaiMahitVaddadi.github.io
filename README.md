# dev build — saimahitvaddadi.github.io

This branch holds the **built dev target** only: everything in prod, plus all blog posts and the full Writing index, the consulting hub (with the "draft" bar), Morphogen, and the whole InteractiveRxn app under `/interactiverxn/`.

- **Source:** the source lives on `main` (and feature branches) in `src/`. Do not edit this branch by hand.
- **Rebuild:** run `python scripts/build.py --target dev`, `scripts/sync_interactiverxn.sh <InteractiveRxn site/dist> dist/dev` and `python scripts/prerender.py dist/dev`. Then replace this branch's contents with `dist/dev` (see `scripts/deploy_dev.sh` on main).
- **Pages:** GitHub Pages serves `main` (prod), not this branch. The repo is public, so everything here is readable on GitHub.
