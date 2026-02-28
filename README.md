# Moat Trajectory Quality

A fully **client-side** equity analytics dashboard that computes Quality / Growth / Defensive / Fragility / Moat Trajectory scores from uploaded Excel fundamentals. No backend required – runs entirely in the browser.

---

## Features

- **Upload** `.xlsx`, `.xls`, or `.csv` with tickers + historical fundamentals
- **Auto-detects** long format (Ticker, Date, Metrics…) and wide format (Ticker, Metric_YYYY…)
- **Column mapping UI** with alias detection and unit settings
- **Data validation** – coverage %, missingness heatmap, duplicate detection, unit auto-suggest
- **5-factor model** computed client-side:
  - Quality (ROIC, FCF margin, margins, balance sheet, capital discipline)
  - Growth (Revenue / EPS / EBITDA CAGR, Rule of X)
  - Defensive (beta, leverage, FCF consistency, margin stability)
  - Fragility (leverage risk, FCF volatility, margin drawdowns)
  - Moat Trajectory (Theil–Sen ROIC trend, ROIC spread vs WACC, persistence, reinforcement)
- **Moat classification**: Strengthening / Stable / Eroding / Turnaround
- **Cross-sectional percentile ranking** across uploaded universe
- **Weight presets**: Quality First, GARP, Defensive Compounders, Moat Hunters
- **Dashboard pages**: Universe Overview, Moat Lab, Factor Decomposition, Portfolio View, Screening
- **Exports**: CSV, Tear Sheet (Print-to-PDF), Session JSON
- **Persistence**: IndexedDB sessions with Recent Sessions list
- **Deploy**: GitHub Actions → GitHub Pages (static)

---

## Run Locally

### Prerequisites

- Node.js ≥ 18
- npm ≥ 8

```bash
# Clone the repo
git clone https://github.com/<your-org>/MoatTrajectoryQuality.git
cd MoatTrajectoryQuality

# Install dependencies
npm install

# Start dev server
npm run dev
```

The app opens at `http://localhost:5173`.

### Run Tests

```bash
npm test
# Or in watch mode:
npm run test:watch
```

### Build for Production

```bash
npm run build
# Output is in ./dist/
npm run preview    # local preview of production build
```

---

## Deploy to GitHub Pages

### 1. Enable GitHub Pages

Go to your repo **Settings → Pages**:
- **Source**: GitHub Actions
- No custom domain required

### 2. Set the Base Path

Go to **Settings → Secrets and variables → Actions → Variables** and create:

| Name | Value |
|---|---|
| `BASE_PATH` | `/MoatTrajectoryQuality/` |

> Replace `MoatTrajectoryQuality` with your actual repo name.

### 3. Push to `main`

The workflow in `.github/workflows/deploy.yml` runs automatically:

1. **Test** – runs `npm test` (vitest unit tests)
2. **Build** – `npm run build` with `BASE_PATH` env var
3. **Deploy** – uploads `./dist` to GitHub Pages

Your app will be live at `https://<your-org>.github.io/<repo-name>/`.

---

## Input Format

### Long Format (preferred)

| Ticker | Date | Revenue | EBITDA | ROIC | GrossMargin | … |
|---|---|---|---|---|---|---|
| AAPL | 2023-12-31 | 383285 | 123456 | 0.28 | 0.43 | … |

**Required**: `Ticker`, `Date`
**Optional**: All metric columns, `PeriodType` (Annual/Quarterly)

### Wide Format

| Ticker | Revenue_2020 | Revenue_2021 | ROIC_2020 | ROIC_2021 |
|---|---|---|---|---|
| AAPL | 274515 | 365817 | 0.25 | 0.27 |

Automatically converted to long format internally.

### Download Template

Click **Download Template** in the Upload page to get a sample `.xlsx` file.

---

## Factor Definitions

Open the **Definitions** drawer (bottom-left) in the app for full formula documentation.

### Quick Reference

| Factor | Key Driver | Higher = |
|---|---|---|
| Quality | ROIC level & stability, FCF, margins, B/S health | Better business |
| Growth | Revenue & EPS CAGR | Faster growth |
| Defensive | Low beta, low leverage, FCF consistency | More defensive |
| Fragility | Leverage risk, FCF volatility, margin drawdown | More fragile |
| Moat | ROIC trend (Theil–Sen), ROIC vs WACC, persistence | Stronger/widening moat |

**Composite** = Σ(factor_percentile_rank × weight) / Σ(weights)
Fragility is inverted (lower fragility = better) before weighting.

---

## Project Structure

```
src/
├── engine/
│   ├── math.ts          # Pure math: winsorize, CAGR, Theil-Sen, percentile rank
│   ├── parser.ts        # Excel parsing, wide→long conversion, template generator
│   ├── validator.ts     # Coverage, missingness, unit detection, dedup
│   └── scoring.ts       # Quality/Growth/Defensive/Fragility/Moat computation
├── storage/
│   └── db.ts            # IndexedDB (idb) session persistence
├── pages/
│   ├── UploadPage.tsx
│   ├── UniverseOverview.tsx
│   ├── MoatTrajectoryLab.tsx
│   ├── FactorDecomposition.tsx
│   ├── PortfolioView.tsx
│   └── ScreeningPage.tsx
├── components/
│   ├── ColumnMapper.tsx
│   ├── ValidationPanel.tsx
│   ├── ScoreTable.tsx
│   ├── SessionBar.tsx
│   ├── SettingsDrawer.tsx
│   └── DefinitionsDrawer.tsx
├── utils/
│   └── export.ts        # CSV, tear sheet, PNG export
├── types/index.ts
├── App.tsx
└── tests/               # Vitest unit tests
    ├── math.test.ts
    ├── parser.test.ts
    ├── scoring.test.ts
    └── validator.test.ts
```

---

## Tech Stack

- **Vite** + **React 18** + **TypeScript**
- **Tailwind CSS** (dark Bloomberg-style theme)
- **Recharts** (charts)
- **SheetJS / xlsx** (Excel parsing)
- **idb** (IndexedDB)
- **Vitest** (unit tests)
- Hash routing (compatible with GitHub Pages)

---

## Session Export / Import

Sessions are saved automatically to IndexedDB.

- **Export**: Click **Export** in the top bar → downloads `moat-session-*.json`
- **Import**: Click **Import** → upload a previously exported JSON → fully restores data, mappings, weights, and saved screens

---

## License

MIT
