# Inside a plant cell

An explorable 3D plant cell for grade 7 life science, by Tideline Learning Studio.
Learners turn and zoom a cut-open plant cell, pick parts to learn what they do,
take a guided tour, try a 6-question find-it challenge, and compare with an animal cell.

**Open `index.html` in a browser.** It works straight from the file (no server needed),
so it can sit on a shared drive, an LMS or any static host.

## What's here

| Path | What it is |
| --- | --- |
| `index.html`, `app.css` | The page and its styles (tokens only) |
| `src/content.js` | All learner-facing text: 12 parts, tour order, challenge questions |
| `src/scene3d.js` | The 3D cell, built from simple three.js shapes |
| `src/diagram2d.js` | The labeled 2D diagram shown when WebGL isn't available |
| `src/main.js` | Parts list, info card, tour, challenge, toggles |
| `dist/app.js` | The built bundle (three.js included). Committed, so no build is needed to run |
| `tokens.css`, `components.css`, `CLAUDE.md`, `scripts/check.cjs` | Copied from the Tideline brand kit. Project tokens are at the end of `tokens.css` |
| `scripts/test.cjs` | Behaviour test: keyboard, screen reader text, tour, challenge, reduced motion, 2D fallback |

## Change and check

```bash
npm install
npm run build      # after any change in src/
npm run check      # Tideline brand check (contrast, phone width, tokens)
npm test           # behaviour test; add --shots shots/ for screenshots
```

three.js comes from npm and is bundled into `dist/app.js`, so it's served from this
project, never a CDN. Add `?view=2d` to the address to see the flat diagram.

## Science sources

- OpenStax, *Biology 2e*, section 4.3 Eukaryotic Cells: https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells
- Plant Golgi making cell wall materials: Driouich et al. (2012), *Frontiers in Plant Science* 3:79
- Central vacuole size: BioNumbers (Harvard), entry 108542
