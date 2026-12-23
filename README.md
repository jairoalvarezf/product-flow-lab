# Product Flow Lab · Photo Desk

An independent, interactive seller-operations prototype by Jairo Alvarez. It demonstrates how per-photo feedback can make a listing-quality problem understandable and recoverable without asking a seller to guess what went wrong.

**[Related portfolio case](https://jairoalvarez.me/work/photo-studio)**

## Try it locally

Node 20+; the app, model tests and build require no dependencies.

```sh
npm ci
npm test
npm run build
npm run dev
```

Open `http://127.0.0.1:8000`. The build in `dist/` is a static site: it can be served by any static host without an application server. The development server listens on localhost only.

The optional browser regression suite uses Playwright and a local Chromium executable. If Playwright is installed in your environment, run:

```sh
npm run build
npm run test:browser
```

Set `PLAYWRIGHT_MODULE` to an existing Playwright module path or install it separately; set `CHROMIUM_PATH` to an existing browser executable if needed. Screenshots are saved in the ignored `test-results/` directory.

## What this explores

A broken photo feedback loop is not solved simply by displaying an error. Each decision in this prototype answers a recovery need:

- **Identify the affected photo.** Listing-level issue counts lead directly to the individual image and its specific feedback. Unaffected photos remain separate.
- **Explain what to change.** Synthetic examples demonstrate cropped framing, poor detail visibility and distracting backgrounds; each has concrete guidance.
- **Preview before changing.** Compare the existing image and a proposed replacement. Changing a local file opens a preview, not a save operation.
- **Make recovery reversible.** Confirm changes one photo at a time, cancel before confirmation, undo afterwards and retry if a file cannot be opened.
- **Close the loop.** The filter, review count, next-issue action and meaningful empty state keep the remaining work visible.

These decisions are inspired by Jairo's documented seller-photo moderation work, but the code, visuals, catalog and issue examples here are newly constructed and independent. This is **not** Mercado Libre code, a reproduction of confidential assets, an official design system, or a production service. No performance or customer-outcome claim is made for this prototype. The code implementation and regression checks were created with AI-assisted collaboration; the product design decisions and case provenance are identified separately.

## Boundaries and privacy

No account, network upload, real photo scoring, AI inference, payment or external application API. The SVG assets are hand-authored synthetic illustrations. The sample issues are predefined. A user-selected JPEG, PNG or WebP is decoded locally through a temporary object URL; the deterministic file checks inspect only format, size (10 MB maximum) and dimensions (800 × 800 pixels minimum, an illustrative prototype rule). The user must assess the actual visual guidance. A confirmed photo is marked **reviewed**, not approved by an external moderation system.

Files and choices exist only in the open browser tab. Reset or reload removes the session. No localStorage, cookies, analytics, credentials, or real catalog data.

## Source and verification

- `src/model.mjs`: deterministic review state and transaction-like reducer; confirming a staged preview is the only action that changes an individual photo.
- `src/app.mjs`: accessible native controls, responsive interaction rendering, focus management and local file decoding.
- `styles.css`: shared color, type and spacing tokens, layouts and visible states; reduced-motion support.
- `assets/`: source SVGs for the synthetic catalog, including illustrative recovery comparisons.
- `tests/model.test.mjs`: preview/cancel/confirm/undo, file constraints, per-photo isolation, filters and empty/reset state.
- `tests/browser.mjs`: browser interactions, keyboard focus, responsive workspace rail / inspector, invalid file retry, local replacement, image loading, responsive widths and absence of external network calls.

The prototype is intentionally bounded to the decision and recovery experience. It does not claim user-study validation or equivalent accessibility certification; those require a separate evaluation with representative users and assistive technologies.

## Interface foundations

The product interface is a new, independent reconstruction informed by the portfolio's measured design foundations: blue action and emphasis roles, a 15% blue secondary surface, red error markers on a 4% black feedback surface, 5/6px component radii, 32/48px controls and the 4/12/16/24px spacing rhythm. The native source type family is Proxima Nova; the app uses it only if locally available, then bundled Inter Latin variable (SIL OFL 1.1; `assets/OFL.txt`) or a system fallback, with no external font calls. The darker blue emphasis role is used for readable button labels, and error text is darker than its marker for contrast. The workspace shell, synthetic catalog, status semantics, and responsive layout are adaptations for this prototype, not documented production components. Blocking feedback uses a newly authored generic 16px red circular marker, 4px red stripe, 64px desktop and 84px mobile minimum message geometry derived from the reference; close/other glyphs are independent code equivalents, not republished proprietary icons. The comparison and undo workflow are independent product-design extensions, not a reconstruction of an entire original screen. All icons and illustrations are newly authored; no private design assets or source file links are published.
