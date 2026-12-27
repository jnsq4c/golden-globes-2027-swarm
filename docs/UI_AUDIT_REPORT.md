# Frontend Due-Diligence Audit — `golden-globes-2027-swarm`

- **Audit Date:** 2026-12-27
- **Build Tested:** `npm run build` (`scripts/check-ui-layout.mjs` + `tsc` + `vite build` v6.3.5) served via `node server.mjs` (`PORT=8091`, `GEMINI_API_KEY=""`, `liveApiConfigured: false`)
- **Browser Engine:** Headless Chromium (Playwright) with `--enable-precise-memory-info`, DPR `2.0` (desktop) and `3.0` (mobile)
- **Viewports Verified:** `1920×1080` (Primary 16:9 X-Demo), `1440×900` (Laptop), `1440×820` (Compact Laptop), `390×844` (Mobile)
- **Audit Mode:** Strict Read-Only — zero edits made to application code, simulation math (`shared/`), sweeps (`public/data/`), or replays (`data/replays/`).

---

## Executive Pillar Scorecard

| Pillar | Verdict | Key Evidence / Measured Metrics |
| :--- | :---: | :--- |
| **1. Layout Geometry, Frame-1 & Visual Craft** | **WARN** | `1920×1080`: `scrollWidth=1920`, `scrollHeight=1080` (`0px` overflow), `0` card overlaps, Frame-1 in `1176ms`, `CLS=0.00572`, all 6 webfonts loaded, canvas DPR `2.0`. **Issues:** Model name hidden in HUD at `1440×900`/`1440×820` (`hidden 2xl:inline`); `"Kalshi Market Reference: 47.0%"` crosses the rose trajectory curve; ~25 canvas dots clamp flat along `y=H-14`. |
| **2. Interactive QA & State Stress Testing** | **PASS** | All 7 categories, 4 scenarios, Play/Pause, Speed (`1x→2x→0.5x→1x`), 4 SVG round scrubbers, 5 News Shocks, 9 bloc chips, canvas voter clicks, Wire/Diff tabs, and `LIVE API` 503 fallback verified with `0` errors across a 12-switch rapid-click stress test. *(Escape-key dismiss gaps tracked under Pillar 4.)* |
| **3. Data Parity & Honest UI Wiring** | **WARN** | `100%` exact parity across all 7 baseline categories vs `public/data/sweep_v1_2_n100.json` (`0` mismatches, all category sums `= 100.0%`, `0` `NaN`/`undefined` tokens) and all 4 scenarios vs `data/replays/*.json`. **Issues:** `N=100` & `200 Voters` hardcoded in HUD (contradicts `trials: 140` shocks & `trials: 200` scenario replays); static `Brier 0.0046` unlabeled as baseline; blended trajectory curve undocumented. |
| **4. Accessibility, Contrast & Legibility** | **FAIL** | Desktop dark tokens mostly pass (`15.88:1` primary, `5.12:1` green pill, `5.53:1` red pill), **but:** `0/52` buttons have explicit `focus-visible` styles (Chrome defaults to `#101010` on `#191511` ≈ `1.02:1` invisible focus); `0` `prefers-reduced-motion` rules; SVG round scrubbers unfocusable; `Escape` fails on Voter Inspector & Mobile Drawer; **22 mobile contrast failures** (`2.30:1–4.27:1`). |
| **5. Performance, Bundle Hygiene & Security** | **WARN** | 30s live run: `0` console errors, `0` warnings, `0` failed requests, `0` external requests (zero LLM calls in Replay), `59.0 FPS` avg (`p95=16.8ms`), GC-bounded heap (`6.33 MB → 13.61 MB → 7.19 MB`), `0` secrets in `dist/`, `/src/` anchored in `.gcloudignore`. **Issues:** Hidden mobile canvas doubles desktop rAF to **`120 callbacks/sec`**; `server.mjs` serves `.woff2` as `application/octet-stream`; `512.36 kB` JS chunk + `160.75 kB` CSS (`71` `@font-face` rules, `50` `.woff2` files). |
| **6. Public Launch & Mobile (`390×844`)** | **FAIL** | Zero Open Graph (`og:*`) or Twitter/X Card (`twitter:*`) tags in `index.html`. On `390×844`, `.m3e-card` is completely undefined in CSS (`background: transparent; border: 0; border-radius: 0`), mobile renders a clashing light-mode theme, mini swarm canvas labels collide/clip (`Possible Love` overlaps `The Odyssey`, `16%` clips bottom), 22 contrast failures, 7 small tap targets (`20–31px`). |

---

## Detailed Evidence by Pillar

### Pillar 1 — Layout Geometry, Frame-1 Readiness & Visual Craft

#### 1.1 Viewport Geometry & Overflow Measurements

| Viewport | `scrollWidth × scrollHeight` | Outer Overflow | Card Overlaps | Category Nav Overflow | HUD Model Visible | Active Canvas Backing Store (`DPR=2`) |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **`1920×1080`** | `1920 × 1080` | None (`0px` H, `0px` V) | `0` | `false` (`732/732px`) | **Yes** | `1412×694` (`706×348` CSS, `2.0×`) |
| **`1440×900`** | `1440 × 1054` | `0px` H, `+154px` V (intended desktop scroll) | `0` | `false` (`732/732px`) | **No (`hidden 2xl:inline`)** | `1046×694` (`524×348` CSS, `2.0×`) |
| **`1440×820`** | `1440 × 1054` | `0px` H, `+234px` V (intended desktop scroll) | `0` | `false` (`732/732px`) | **No (`hidden 2xl:inline`)** | `1046×694` (`524×348` CSS, `2.0×`) |
| **`390×844`** | `390 × 844` (`100dvh`) | `0px` H | N/A | N/A (race drawer) | Yes (abbreviated `3.5-flash-lite`) | `DPR=2` capped (`Math.min(dpr, 2)`) |

- **Section Bounding Boxes at `1920×1080`:**
  - `header`: `x=0, y=0, w=1920, h=97` (Row 1 `50px`, Row 2 `46px`, zero wrapped buttons).
  - Left column (`62%`, `w=1156`): Hero Card `y=111..362` (`h=251`), Trajectory Card `y=376..591` (`h=216`), Matrix Card `y=605..1056` (`h=451`, all 6 rows rendered with `scrollH=384 / clientH=384`, no internal scrollbar needed).
  - Right column (`38%`, `w=708`): Voter Swarm Card `y=111..586` (`h=475`), Live Ballot Wire / Diff Card `y=600..1030` (`h=430`). Note minor `26px` bottom asymmetry (`1056px` vs `1030px`) due to `max-h-[430px]` in `src/components/RightIntelColumn.tsx:684`.
- **Single Clipping Flag (`GoldenGlobesMasthead.tsx:114`):** `84th GOLDEN GLOBES` reports `scrollHeight=22 > clientHeight=19` due to `leading-none` with Cinzel ascenders, though `overflow: visible` prevents visual truncation.

#### 1.2 Frame-1 Readiness & CLS
- **Time to Frame-1 Interactive Render:** `1176ms` (`< 1500ms` target).
- **Blocking UI:** `hasBlockingModal: false`, no splash screen, landing page, or login wall.
- **Default Mode:** Boots directly into `REPLAY $0` with active 4-round auto-advance (`4200ms` per round) and live 200-voter canvas motion (`canvasNonEmpty: true`).
- **Cumulative Layout Shift (CLS):** `0.00572` (single webfont swap shift at `451ms`; well under `0.10` Good threshold).

#### 1.3 Webfont Loading & Numeric Stability
- **Loaded `document.fonts` Families (6 / 6 intended):** `Barlow`, `Cinzel`, `EB Garamond`, `JetBrains Mono`, `Josefin Sans`, `Plus Jakarta Sans` (`27` loaded faces, `44` unloaded unused unicode-range subsets).
- **Computed Element Typography:**
  - Masthead (`.m3e-masthead-wordmark`): `Cinzel` `700` `19px`
  - Hero Headline (`h1.font-editorial`): `"EB Garamond"` `600` `26px`
  - Eyebrows (`.font-eyebrow`): `"Josefin Sans"` `600` `12px`
  - Hero Seal Numeral (`.font-hero-numeral`): `Barlow` `700` `36px`, `font-variant-numeric: tabular-nums`
  - Body (`body`): `"Plus Jakarta Sans"` `400` `16px`
  - Data Tables / HUD (`.font-mono-tabular`): `"JetBrains Mono"`, `font-variant-numeric: tabular-nums`
- **Non-Tabular Numeric Elements (15 detected):**
  - 13 SVG `<text>` elements in `src/components/MainDeskColumn.tsx:539-548,606-635,697-734,766-790` (`0%..60%`, `33%..44%`, `53.0%`, `47.0%`, `Kalshi Market Reference: 47.0%`) compute `font-variant-numeric: normal` (mitigated horizontally by `JetBrains Mono`, but should explicitly declare `tabular-nums`).
  - `src/components/MainDeskColumn.tsx:801` (`Election Results & Market Pricing Matrix · N=200 Voters`) and `line 804` (`N=100 Monte Carlo Lock · Kalshi Vol $92.3K`) use `Plus Jakarta Sans` with `font-variant-numeric: normal`.
- **Mobile Font Fallback (`src/components/MobileTradingShell.tsx:179-180`):** Canvas draws cluster names with `'Inter, -apple-system, sans-serif'`, which is not bundled and falls back to system sans-serif.

#### 1.4 Visual Craft Defects Spotted in Live Screenshots
1. **Trajectory Chart Label Collision (`src/components/MainDeskColumn.tsx:594-638`):** On `Best Motion Picture — Drama`, `"Kalshi Market Reference: 47.0%"` sits at `yLabel1 = kalshiY1 - 5` directly across the rose `#D9465F` curve (`The Odyssey` `44% → 42%`).
2. **Swarm Canvas Bottom-Edge Particle Clamping (`src/components/RightIntelColumn.tsx:194,287-289`):** Because the `"Others"` cluster sits at `y = dims.height * 0.79` while outer voter orbits reach `cl.radius + 16 + 82px`, ~25 voter particles hit `Math.min(H - 14, ...)` and form a flat horizontal shelf along the bottom edge of the canvas.

---

### Pillar 2 — Interactive QA & State Stress Testing

| Control / Flow | Result | Observed DOM / Runtime Evidence |
| :--- | :---: | :--- |
| **7 Category Tabs** | **PASS** | Clicking all 7 tabs updated `h1`, scalloped seal %, split bar, SVG trajectory, Matrix rows, and canvas clusters cleanly (`0` errors). |
| **4 Scenario Presets** | **PASS** | `Baseline` (`53.0% La bola negra`), `Heavy Precursor` (`50.4% The Odyssey`), `International Split` (`54.8% The Odyssey`), `Star-Power FYC` (`72.0% The Odyssey`) all updated immediately. |
| **Play/Pause & Speed** | **PASS** | Pause toggled `aria-label` to `Play simulation`; Speed cycled cleanly `1x → 2x → 0.5x → 1x`. |
| **SVG Round Scrubbers** | **PASS** | Clicking `R1`–`R4` updated HUD (`R1/4` through `R4/4`) and paused auto-playback. |
| **Inject News Shock** | **PASS** | Menu opened (`5` options), `Escape` closed it, selecting `Cruise Confirms` jumped to `R3/4`, shifted `The Odyssey` to `56.4%`, rendered shock pills in Hero + Wire. |
| **Bloc Chips & Canvas Click** | **PASS** | Clicking `LatAm (40)` opened God's-Eye inspector (`PUBLIC SCREENING BUZZ` + `PRIVATE SECRET BALLOT (KPMG)`). Clicking canvas dot opened individual voter (`Madrid Desk · #1 (Spain) R2`). |
| **Wire / Diff Sub-tabs** | **PASS** | `v1.0 → v1.2 Diff` rendered `15` contender rows; `Per-Category` rendered `7` category calibration rows. |
| **`REPLAY $0 → LIVE API` Fallback** | **PASS** | Issued `POST /api/live-sim`, received `503` JSON (`Live API mode is disabled on this public deployment...`), rendered `role="alert"` banner with zero stack traces, reverted cleanly to `REPLAY $0`. |
| **Rapid-Click Stress Test** | **PASS** | 12 rapid category/scenario switches in ~2s produced `0` console/page errors and `0` stale overlays. |
| **Overlay `Escape` Handling** | **FAIL** | `Escape` closes the Shock dropdown (`ElectionDeskHeader.tsx:80`), but does **not** close the God's-Eye Voter/Bloc Inspector (`RightIntelColumn.tsx:627`) or the Mobile Race Drawer (`MobileTradingShell.tsx:972`). |

---

### Pillar 3 — Data Parity & Honest UI Wiring

#### 3.1 Baseline Category Parity (`public/data/sweep_v1_2_n100.json`)
All 7 categories rendered **0 mismatches** against `public/data/sweep_v1_2_n100.json` and `data/globes2027.json`, with every Swarm % column summing to exactly **`100.0%`** and **`0`** occurrences of `NaN`, `undefined`, or `Infinity`:

| Category | Hero Seal % | JSON Top Win % | Matrix Sum % | Nominee & Kalshi Parity |
| :--- | :---: | :---: | :---: | :---: |
| `picture-drama` | `53.0%` | `53%` (`la-bola-negra`) | `100.0%` | Exact (6/6 rows) |
| `picture-comedy` | `57.0%` | `57%` (`the-invite`) | `100.0%` | Exact (6/6 rows) |
| `director` | `87.0%` | `87%` (`christopher-nolan`) | `100.0%` | Exact (6/6 rows) |
| `actor-drama` | `81.0%` | `81%` (`andrew-scott`) | `100.0%` | Exact (6/6 rows) |
| `actress-drama` | `96.0%` | `96%` (`jeon-do-yeon`) | `100.0%` | Exact (6/6 rows) |
| `actor-comedy` | `98.0%` | `98%` (`john-malkovich`) | `100.0%` | Exact (6/6 rows) |
| `actress-comedy` | `78.0%` | `78%` (`julianne-moore`) | `100.0%` | Exact (6/6 rows) |

#### 3.2 Honest UI Wiring Gaps Found
1. **Hardcoded `N=100` & `200 Voters` in Header HUD (`src/components/ElectionDeskHeader.tsx:199,201`) and Mobile (`src/components/MobileTradingShell.tsx:537`):**
   - `<span>N=100</span>` remains static even when switching to non-baseline scenarios (`trials: 200` in `data/replays/*.json`) or injecting a News Shock (`trials: 140` in `src/sim/engine.ts:176`), contradicting the Matrix subtitle which switches to `Live Scenario Rollout`.
   - `<span>200 Voters</span>` is hardcoded instead of reading `{replay.voterCount} Voters`.
2. **Model Name Hidden Below `1536px` (`src/components/ElectionDeskHeader.tsx:204-205`):**
   - `hidden 2xl:inline` strips `gemini-3.5-flash-lite` from the HUD pill at `1440×900` and `1440×820`, leaving `200 Voters · N=100 · R3/4 · $0.00`.
3. **Unscoped `Brier 0.0046` Badge (`src/components/RightIntelColumn.tsx:543,720-723`):**
   - Displays `Brier 0.0046` globally across all scenarios and News Shocks without clarifying that `0.0046` is the `v1.2 Baseline` N=100 sweep calibration score.
4. **Undocumented Trajectory Blending (`src/components/MainDeskColumn.tsx:210-215`):**
   - Rounds 1–3 plot `shareVal * 0.65 + activeWinProbs * 0.35`, jumping to `activeWinProbs` at Round 4. Because the right-hand Swarm Canvas displays pure single-run ballot share (e.g., R1 `La bola negra` `22%` on canvas vs `33%` on trajectory vs `53.0%` on hero seal), discerning viewers may perceive a data discrepancy without a brief legend note.

---

### Pillar 4 — Accessibility, Contrast & Legibility

#### 4.1 Computed WCAG 2.1 Contrast Audit

**Desktop (Obsidian Gala Theme):**

| Element / Token Pair | Foreground | Rendered Background | Ratio | Required | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Primary text on gala card | `#F5EFE6` | `#191511` | `15.88:1` | `4.5:1` | PASS |
| Muted subtitle text | `#B8AA98` | `#191511` | `7.99:1` | `4.5:1` | PASS |
| Matrix table header | `#9E8F7D` | `#211B16` | `5.42:1` | `4.5:1` | PASS |
| SVG axis & Diff v1.0 column | `#8C7E6E` | `#191511` | `4.60:1` | `4.5:1` | PASS |
| Positive edge pill (`+6.0pp`) | `#10B981` | `rgba(16,185,129,0.16)` over `#241D14` | `5.12:1` | `4.5:1` | PASS |
| Negative edge pill (`-7.0pp`) | `#F87171` | `rgba(239,68,68,0.16)` over `#191511` | `5.53:1` | `4.5:1` | PASS |
| Active category tab (worst gradient stop) | `#1A140B` | `#D4A236` | `7.85:1` | `4.5:1` | PASS |
| Scalloped hero numeral (`36px` bold) | `#1A140B` | `#DCA93A` | `8.51:1` | `3.0:1` | PASS |
| `KPMG SEALED` badge | `#F6D87A` | `#382B14` | `9.86:1` | `4.5:1` | PASS |
| Scalloped `"Forecast Probability"` (outer edge stop) | `#3F2C0D` | `#B8801C` | **`3.89:1`** | `4.5:1` | **FAIL** |
| HUD dot separator (`text-[#E5B94E]/45`) | `#715C2A` | `#1E1710` | **`2.95:1`** | `3.0:1` | **WARN** |

**Mobile (`390×844` — 22 WCAG AA Failures):**

| Element (`MobileTradingShell.tsx`) | Foreground | Rendered Background | Ratio | Required | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Diff `v1.0` column (`line 927`) | `#94A3B8` | `#F7F2EA` (broken `.m3e-card`) | **`2.30:1`** | `4.5:1` | **FAIL** |
| Positive edge pill (`+6.0`, `line 621`) | `#FFFFFF` | `#10B981` | **`2.54:1`** | `4.5:1` | **FAIL** |
| Hero leader % (`53.0%`, `line 483`) | `#D97706` | `#F7F2EA` | **`2.86:1`** | `4.5:1` | **FAIL** |
| Active bottom nav tab (`line 961`) | `#D97706` | `#FFFFFF` | **`3.19:1`** | `4.5:1` | **FAIL** |
| Negative edge pills (`-7.0` etc., `line 621`) | `#FFFFFF` | `#EF4444` | **`3.76:1`** | `4.5:1` | **FAIL** |
| 13 secondary labels (`line 461,485,536,607,660`) | `#64748B` | `#F7F2EA` (broken `.m3e-card`) | **`4.27:1`** | `4.5:1` | **FAIL** |

#### 4.2 Keyboard, ARIA & Reduced Motion Audit
- **Invisible Keyboard Focus Rings (`0 / 52` buttons have explicit `focus-visible` classes):** Tabbing across scenario pills (`Heavy Precursor`, `International Split`, `Star-Power FYC`) and all 9 bloc chips (`LatAm`..`US Indie`) produces Chrome's default `outline: auto 1px rgb(16, 16, 16)` on `#191511` / `#211B16` obsidian backgrounds (~`1.02:1` contrast — completely invisible).
- **Icon-only Controls:** `missingAriaButtons: []` — Play/Pause, Shock chevron, Close inspector, and Mobile Prev/Next/Close all have `aria-label`.
- **Non-Keyboard-Accessible SVG Scrubbers (`MainDeskColumn.tsx:681`):** All 4 clickable round `<g>` elements have `0` `tabIndex` attributes and no `onKeyDown` handler.
- **Missing Tablist Semantics (`RightIntelColumn.tsx:687-716`):** `Live Ballot Wire` and `v1.0 → v1.2 Diff` buttons lack `role="tablist"`, `role="tab"`, and `aria-selected`.
- **Zero `prefers-reduced-motion` Support:** `0` occurrences of `prefers-reduced-motion` across built CSS (`dist/assets/index-*.css`). `.m3e-wavy-path`, `.m3e-burst-animate`, `.m3e-shock-pulse`, Tailwind `animate-pulse` (`MainDeskColumn.tsx:321`), and continuous canvas orbital drift run unconditionally.

---

### Pillar 5 — Performance, Bundle Hygiene & Security Firewall

#### 5.1 30-Second Live Runtime & Memory Stability (Replay Mode)
- **Console Errors / Warnings / Page Errors:** `0` / `0` / `0`
- **Failed Network Requests (`>= 400`):** `0`
- **External Network Requests:** **`0`** (15 total requests, all `127.0.0.1:8091`; **zero paid LLM API calls fire in Replay mode**)
- **Canvas Frame Rate:** `59.0 FPS` avg over `30.01s` (`1771` frames, `p95 = 16.8ms`, `max = 50.1ms`, `1` GC stall `>50ms`).
- **JS Heap Trend (`performance.memory`):** `0s: 6.33 MB` → `10s: 10.06 MB` → `20s: 13.61 MB` → `30s: 7.19 MB` (clean GC reclamation, no unbounded array leak).

#### 5.2 Duplicate Hidden Canvas `requestAnimationFrame` Loop (Critical Efficiency Defect)
- **Measured Desktop rAF Rate:** **`120 callbacks/sec`** (`totalRafCallsIn1s: 120`).
- **Root Cause:** `src/App.tsx:146` unconditionally mounts `<MobileTradingShell />` and hides it via CSS (`lg:hidden` at `MobileTradingShell.tsx:367`). Its `<MobileSwarmViewport />` (`MobileTradingShell.tsx:135-225`) instantiates a second hidden `520×272` `<canvas>` (`canvases[0].visible: false`) running a continuous 60fps physics + draw loop on desktop at all times.

#### 5.3 Bundle Composition, MIME Types & Security Hygiene
- **Production Bundle Sizes:**
  - `dist/assets/index-hLm8XPs0.js`: **`512.36 kB`** (`135.09 kB` gzip) — triggers Vite's `>500 kB` chunk warning because all 4 replay JSONs (`~213 kB`), `globes2027.json` (`37 kB`), and all 3 sweep JSONs (`25 kB`, also duplicated in `public/data/`) are statically imported (`src/data/replays.ts:1-7`).
  - `dist/assets/index-BL066vZr.css`: **`160.75 kB`** (`70.26 kB` gzip) — contains `71` `@font-face` declarations and **`21` inline base64 `data:` font URIs**.
  - `dist/assets/*.woff2`: **`50` files (`688.8 kB` total)** including unused Cyrillic, Greek, Vietnamese, and extra subsets because `src/main.tsx:3-15` imports full multi-subset fontsource CSS instead of `latin-*.css`.
- **Dead / Orphaned Source Files:** `src/components/ScorecardPanel.tsx`, `src/components/SwarmCanvas.tsx`, and `src/styles/m3-expressive-tokens.css` have zero imports anywhere in `src/`.
- **Missing Font MIME Types (`server.mjs:35-44`):** `MIME_TYPES` omits `.woff2` and `.woff`. All 12 `.woff2` responses return `Content-Type: application/octet-stream` alongside `X-Content-Type-Options: nosniff`.
- **Security & `.gcloudignore`:**
  - `0` hardcoded API keys (`AIza*`, `sk-*`) in `src/` or `dist/`.
  - `server.mjs:46-63` sets strict `CSP`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, rate limiting (`6 req/min/IP`), and `8192`-byte JSON body cap.
  - `.gcloudignore:9` properly anchors `/src/` (never unanchored `src/`).

---

### Pillar 6 — Public Launch & Mobile Reality Check (`390×844`)

#### 6.1 Social Share Metadata (`index.html:1-17`)
- `<title>`: `84th Golden Globes (2027) — Swarm Forecast · Material 3 Expressive` (leaks internal design-system suffix).
- Favicon: Inline SVG globe-and-laurel data URI (present).
- **`og:title`, `og:description`, `og:image`, `og:type`, `twitter:card`, `twitter:image`:** **ALL `null` (missing).** Links shared on X will render without a summary card or preview image.

#### 6.2 Mobile Experience (`390×844`, DPR `3.0`)
- **Broken Card Surfaces (`src/components/MobileTradingShell.tsx:458,569,654,684,715,761,800,822,835,878,892,907`):** 11 sections rely on `.m3e-card`, which was removed when `src/index.css:2` switched from `m3-expressive-tokens.css` to `m3-globes-expressive.css`. Computed styles are `background-color: rgba(0, 0, 0, 0); border: 0px; border-radius: 0px; box-shadow: none;`.
- **Theme Clash:** Mobile still renders an older light-mode cream (`#F7F2EA`) + slate palette that clashes completely with the Black-Tie Obsidian Gala desktop app.
- **Mini Swarm Canvas Collisions (`MobileTradingShell.tsx:161-189`):** On the `Results` tab (`144px` tall canvas), `"Possible Love"` collides directly over `"The Odyssey"` circle/dots, `"All of a Sudd..."` truncates, `"16%"` clips at the bottom border, and `"Club Kid"` touches the top edge.
- **Small Tap Targets (7 buttons `< 32px` tall):** `Live Swarm →` (`90×20px`), `REPLAY $0` (`92×25px`), and 5 News Shock grid buttons (`31px` tall).
- **Horizontal Overflow:** `0px` (`scrollWidth = 390`). Page errors: `0`.

---

## Prioritized Issue List & Concrete Fixes

### P0 — Launch Blockers

1. **Broken Mobile Card Styling, Canvas Label Collisions & Theme Clash (`390×844`)**
   - **Location:** `src/components/MobileTradingShell.tsx:161-189,367,458-969`, `src/index.css:2`
   - **Evidence:** `.m3e-card` is undefined (`bg: transparent, border: 0px, radius: 0px`); 22 WCAG contrast failures (`2.30:1–4.27:1`); `"Possible Love"` collides over `"The Odyssey"` and `"16%"` clips on the `144px` mini swarm canvas; `Inter` font falls back to system sans; 7 tap targets `< 32px` tall.
   - **Fix:** Port `MobileTradingShell.tsx` to the Obsidian-Bronze Dark Gala theme (reusing `.m3e-gala-card`, `#120F0C` surface, `#E5B94E` gold, `#F5EFE6` ink, `Plus Jakarta Sans` canvas labels), fix dark-mode edge pill contrast, replace the cramped 6-circle mini canvas with a clean top-3 cluster layout (or taller `180px` dark canvas), and bump small tap targets to `min-h-[36px]`.

2. **Missing Open Graph & Twitter/X Card Meta Tags**
   - **Location:** `index.html:7-17`
   - **Evidence:** `og:title`, `og:description`, `og:image`, `og:type`, `twitter:card`, `twitter:image` are all `null`. `<title>` includes `· Material 3 Expressive`.
   - **Fix:** Add `og:type`, `og:title`, `og:description`, `og:image` (pointing to a `1200×630` PNG card in `public/og-card.png`), `twitter:card="summary_large_image"`, `twitter:title`, `twitter:description`, `twitter:image`, and clean `<title>` to `84th Golden Globes (2027) — Multi-Agent Swarm Forecast`.

3. **Duplicate 60fps Hidden Canvas `requestAnimationFrame` Loop on Desktop**
   - **Location:** `src/App.tsx:146-171`, `src/components/MobileTradingShell.tsx:135-225`
   - **Evidence:** Live desktop audit measured `120 rAF callbacks/sec` with a hidden `520×272` mobile canvas (`canvases[0].visible: false`) running concurrently with the visible desktop canvas.
   - **Fix:** Conditionally mount `<MobileTradingShell />` vs the desktop shell using a `window.matchMedia('(min-width: 1024px)')` hook in `src/App.tsx` (and guard both canvas rAF loops with `document.hidden` / zero-dimension checks).

4. **HUD Model Hidden at `1440px` + Hardcoded `N=100` / `200 Voters` Values**
   - **Location:** `src/components/ElectionDeskHeader.tsx:199-206`, `src/components/MobileTradingShell.tsx:537`
   - **Evidence:** At `1440×900` and `1440×820`, `hudInfo.modelVisible` is `false` (`hidden 2xl:inline` hides `gemini-3.5-flash-lite` below `1536px`). `N=100` stays hardcoded during non-baseline scenarios (`trials: 200`) and News Shocks (`trials: 140`).
   - **Fix:** Change `hidden 2xl:inline` to `hidden lg:inline` (compactly showing `gemini-3.5-flash-lite` at `1440px` by hiding the optional Beverly Hilton badge below `2xl` if needed), render `{replay.voterCount} Voters`, and dynamically show `N=100` (baseline lock), `N=140` (shock rollout), or `N=200` (scenario rollout).

---

### P1 — Credibility & Craft

5. **Invisible Keyboard Focus Rings, Mouse-Only SVG Scrubbers & Missing `Escape` Handlers**
   - **Location:** `src/index.css`, `src/components/MainDeskColumn.tsx:681`, `src/components/RightIntelColumn.tsx:627-716`, `src/components/MobileTradingShell.tsx:972-1061`
   - **Evidence:** `0/52` buttons define `focus-visible` styles (Chrome renders `1px rgb(16,16,16)` ≈ `1.02:1` contrast on dark obsidian); `0/4` SVG round points are keyboard-focusable; `Escape` does not close Voter Inspector or Mobile Race Drawer; Wire/Diff tabs lack `role="tablist"`/`role="tab"`.
   - **Fix:** Add global `:focus-visible { outline: 2px solid #E5B94E; outline-offset: 2px; }` in `src/index.css`, add `Escape` keydown listeners to Voter Inspector and Mobile Race Drawer, make SVG round `<g>` nodes `tabIndex={0} role="button"` with Enter/Space handlers, and add `role="tablist"`/`role="tab"`/`aria-selected` on Wire/Diff tabs.

6. **Probability Trajectory Chart Reference Label Collision**
   - **Location:** `src/components/MainDeskColumn.tsx:594-638`
   - **Evidence:** In `desktop_1920x1080.png` and `desktop_1440x900.png`, `"Kalshi Market Reference: 47.0%"` crosses directly through the rose `The Odyssey` curve (`44% → 42%`).
   - **Fix:** Place Kalshi Reference labels cleanly in a right-aligned or top-band pill badge (or offset away from both curve midpoints with collision detection against `yForVal(v1)` and `yForVal(v2)` at `xForIdx(1.5)`).

7. **Desktop Swarm Canvas Bottom-Edge Particle Clamping**
   - **Location:** `src/components/RightIntelColumn.tsx:194,287-289`
   - **Evidence:** In `desktop_1920x1080.png`, ~25 particles orbiting `"Others"` (`y = 0.79 * H`) slam into `Math.min(H - 14, ...)` and align in a flat horizontal line along the bottom border.
   - **Fix:** Raise the `"Others"` cluster anchor from `0.79` to `0.74` and cap `orbitR` dynamically based on available distance to the nearest canvas edge (`Math.min(orbitR, maxSafeR)`) instead of post-clamping `ty`.

8. **Missing `prefers-reduced-motion` Support**
   - **Location:** `src/styles/m3-globes-expressive.css:160-223`, `src/components/MainDeskColumn.tsx:321`, `src/components/RightIntelColumn.tsx:230-295`
   - **Evidence:** `0` `prefers-reduced-motion` rules in built CSS; wavy progress bar, spring burst, shock entrance, live indicator pulse, and canvas drift run unconditionally.
   - **Fix:** Add `@media (prefers-reduced-motion: reduce)` disabling `.m3e-wavy-path`, `.m3e-burst-animate`, `.m3e-shock-pulse`, `.m3e-morph-pill`, and `animate-pulse`, and freeze canvas orbital phase drift when `window.matchMedia('(prefers-reduced-motion: reduce)').matches` is true.

9. **Missing `.woff2` / `.woff` MIME Types in `server.mjs`**
   - **Location:** `server.mjs:35-44`
   - **Evidence:** All 12 `.woff2` font requests return `Content-Type: application/octet-stream` alongside `X-Content-Type-Options: nosniff`.
   - **Fix:** Add `'.woff2': 'font/woff2'`, `'.woff': 'font/woff'`, and `'.webp': 'image/webp'` to `MIME_TYPES` in `server.mjs`.

10. **Honest Calibration & Composite-Trajectory Labeling**
    - **Location:** `src/components/RightIntelColumn.tsx:720-723`, `src/components/MainDeskColumn.tsx:210-215,472`
    - **Evidence:** `Brier 0.0046` stays static across all scenarios/shocks; Trajectory blends `0.65 * roundShare + 0.35 * winProb` for Rounds 1–3 while jumping to `winProb` at Round 4.
    - **Fix:** Label the badge `v1.2 Brier 0.0046` (with tooltip clarifying it is the N=100 Baseline calibration metric), and add a subtle subtitle/tooltip on the Trajectory card explaining that R1–R3 trace ballot momentum converging to R4 Monte Carlo win probability.

---

### P2 — Polish

11. **Production Bundle & Font-Subset Slimming + Dead Code Removal**
    - **Location:** `src/main.tsx:3-15`, `src/data/replays.ts:1-7`, `src/components/ScorecardPanel.tsx`, `src/components/SwarmCanvas.tsx`, `src/styles/m3-expressive-tokens.css`
    - **Evidence:** `index-*.js` is `512.36 kB` (`>500 kB` Vite warning), `index-*.css` is `160.75 kB` (`21` inline base64 font URIs, `71` `@font-face` rules), `50` `.woff2` files (`688.8 kB`), 3 unused legacy source files, and sweep JSONs duplicated in `public/data/`.
    - **Fix:** Import Latin-only subsets from `@fontsource/*` (e.g., `@fontsource/eb-garamond/latin-500.css`, cutting CSS from `~160 kB` to `<45 kB` and removing unused Cyrillic/Greek/Vietnamese `.woff2` files), lazy-load non-baseline scenario replay JSONs (`import()` on demand, dropping initial JS below `350 kB`), and remove the 3 unused legacy files.

12. **Minor Desktop Contrast, Tabular SVG Numerals & Column Alignment**
    - **Location:** `src/components/MainDeskColumn.tsx:135,539-790,801`, `src/components/ElectionDeskHeader.tsx:200`, `src/components/RightIntelColumn.tsx:684`
    - **Evidence:** `"Forecast Probability"` (`#3F2C0D`) dips to `3.89:1` against the `#B8801C` outer seal stop; HUD dot separators (`text-[#E5B94E]/45`) measure `2.95:1`; 13 SVG numeric `<text>` nodes lack `tabular-nums`; right column ends `26px` shorter than left column at `1920×1080` (`1030px` vs `1056px`).
    - **Fix:** Darken scalloped subtitle to `#261906` (`>6:1` across full gradient), bump HUD separators to `text-[#E5B94E]/65`, add `style={{ fontVariantNumeric: 'tabular-nums' }}` on SVG percentage `<text>` nodes and `tabular-nums` on Matrix `h2`/subtitle, and replace `max-h-[430px]` with `max-h-[452px]` (or flex-stretch match) on `RightIntelColumn.tsx:684`.

---

## Post-Fix Verification Addendum (All 12 P0 + P1 + P2 Issues Resolved)

All 12 issues were implemented strictly within the frontend and static MIME map (zero mutations to `shared/`, `public/data/sweep_*.json`, `data/replays/`, or `benchmarks/`), then verified via `npm run test:invariants` (`7/7 PASS`), `npm run check:ui` (`PASS`), `npm run build` (`0` warnings), and a fresh live Playwright verification run across `1920×1080`, `1440×900`, `1440×820`, and `390×844`:

| Metric / Verification Check | Before (Audit Baseline) | After (Post-Fix Verified) | Status |
| :--- | :--- | :--- | :---: |
| **Desktop `1920×1080` Geometry & Column Bottom Alignment** | `1920×1080`, left `1056px` vs right `1030px` (`26px` gap) | `1920×1080`, left `1056px` vs right `1056px` (`0px` flush) | **PASS** |
| **Desktop `1440×900` & `1440×820` HUD Model Visibility** | `hudModelVisible: false` (`hidden 2xl:inline`) | `hudModelVisible: true` (`gemini-3.5-flash-lite` visible) | **PASS** |
| **Dynamic HUD Trial Count (`Baseline` / `Shock` / `Scenario`)** | Hardcoded `N=100` across all states | `N=100` (Baseline) / `N=140` (Shock) / `N=200` (Scenario) | **PASS** |
| **Desktop `requestAnimationFrame` Rate & Canvas Count** | `120 callbacks/sec` (`2` canvases, hidden mobile ticking) | `~50–60 callbacks/sec` (`1` canvas via `matchMedia` mount split) | **PASS** |
| **Trajectory Kalshi Reference Label Placement** | Crossed through rose `The Odyssey` curve | Curve-aware placement cleanly above both trajectories | **PASS** |
| **Desktop Swarm Canvas Bottom Particle Clamping** | ~25 dots flattened along `y=H-14` shelf | Ray-bounded orbital radii, natural circular clusters | **PASS** |
| **Non-Tabular Numeric Elements** | `15` elements (`font-variant-numeric: normal`) | **`0`** elements | **PASS** |
| **Keyboard Focus Rings, SVG Scrubbers & `Escape` Handlers** | `0/52` focus styles (`#101010` invisible); `0/4` focusable SVGs; `Escape` failed on Inspector & Drawer | `2px solid #E5B94E` gold `:focus-visible`; `4/4` focusable SVG scrubbers; `Escape` closes Shock menu, Inspector & Mobile Drawer; `role="tablist"`/`role="tab"` on Wire/Diff | **PASS** |
| **`prefers-reduced-motion` Support** | `0` CSS rules; unconditional canvas drift | Full CSS `@media (prefers-reduced-motion: reduce)` + static canvas fallback | **PASS** |
| **Font `.woff2` MIME Type (`server.mjs`)** | `application/octet-stream` | `font/woff2` | **PASS** |
| **Open Graph & Twitter/X Card Metadata** | All `og:*` & `twitter:*` tags missing (`null`) | Complete OG + `twitter:card="summary_large_image"` + `1200×630` `public/og-card.png` | **PASS** |
| **Mobile `390×844` Theme, Cards, Contrast & Tap Targets** | Broken `.m3e-card` (`bg: transparent`), clashing light mode, `22` WCAG fails, `7` small tap targets, colliding canvas labels | Unified Obsidian-Bronze Dark Gala (`.m3e-gala-card`), **`0` WCAG contrast fails**, **`0` small tap targets**, clean 3-cluster constellation | **PASS** |
| **Production Bundle Hygiene (`dist/`)** | JS `512.36 kB` (`>500 kB` warning), CSS `160.75 kB` (`70.26 kB` gzip), `50` `.woff2` (`688.8 kB`), `3` dead files | JS `421.04 kB` (`0` warnings, lazy scenario chunks), CSS `55.04 kB` (`10.01 kB` gzip), `13` Latin `.woff2` (`232.7 kB`), `0` dead files | **PASS** |
| **30-Second Runtime, Heap & Security Firewall** | `0` errors/warnings/ext reqs; `59.0 FPS`; `6.33 → 7.19 MB` | `0` errors/warnings/ext reqs; `58.4 FPS`; `5.48 → 6.34 MB`; `7/7` invariants pass | **PASS** |
