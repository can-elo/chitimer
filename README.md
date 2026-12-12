# ChiTimer

A fast, modular, keyboard-first open-source speedcubing timer built with Next.js, TypeScript, Tailwind CSS, `cubing.js`, and IndexedDB.

## Features (Phases 1–5 Complete)

- **15 Standard Timed WCA Events:** `3×3`, `2×2`, `4×4`, `5×5`, `6×6`, `7×7`, `3×3 OH`, `3BLD`, `Clock`, `Megaminx`, `Pyraminx`, `Skewb`, `Square-1`, `4BLD`, and `5BLD`.
- **Official Random-State Scrambles & 2D/3D Previews:** Background pre-generation queue via `cubing.js`, `<twisty-player>` 2D/3D previews, plus a dedicated WCA 2D & interactive 3D Square-1 visualizer.
- **Zero-Jank High-Precision Timer & Manual Entry:** Measured with monotonic `performance.now()`, stored in integer milliseconds, rendered via isolated `requestAnimationFrame` with `tabular-nums`, keyboard/touch support, plus csTimer-style rapid manual time entry (`1234` → `12.34`, `1:05.43`, `12.34+`, `DNF`).
- **Hardware Support (Stackmat & Bluetooth Smart Cubes):** Real-time 1200-baud Gen3/Gen4 Stackmat RS232 audio decoder via Web Audio API, plus Web Bluetooth smart cube support (`cubing/bluetooth` — GAN, GoCube, Giiker, Moyu) with live move feed, auto-start/solved detection, and TPS tracking.
- **WCA 15s Inspection:** Countdown with low-latency Web Audio API beeps and localized voice cues at 8s & 12s, automatic `+2` after 15s, and auto-`DNF` at 17s.
- **Multi-Session Management & Full Solve Table:** Create, rename, switch, and delete sessions across WCA events; inspect full paginated solve tables with real-time rolling `mo3`, `ao5`, `ao12`, `ao100`, PB highlights, search/filtering, and copyable session summaries.
- **Didactic Analytics Dashboard (Apache ECharts Canvas):** Session and global event-history scatter plots with `ao5`/`ao12`/`ao100` & linear regression trendlines, PB breakthrough step charts, consistency histograms (`σ`, median/IQR, CV%), per-event customizable sub-X goal trackers with streaks, plus an inline mini-trend corner widget.
- **Advanced Themes & Modular Layout:** 6 curated high-contrast themes (Obsidian, Paper Light, Warm Graphite, Midnight Slate, Terminal OLED, Pure Black OLED), configurable timer/scramble font scales, left/right sidebar docking, corner widget positioning, and inline live `ao5`/`ao12` readout.
- **Import & Export (csTimer Compatible):** Full backup/restore in native ChiTimer JSON, two-way csTimer JSON compatibility, and CSV export.
- **Local-First + Optional Cloud Sync (PostgreSQL + Drizzle ORM + Auth.js):** Runs 100% offline in local IndexedDB (feature-flagged cloud accounts ready in `src/lib/feature-flags.ts` + `docker-compose.yml`).
- **Keyboard-First & Bilingual (`en` / `es`):** Automatic Focus Mode and comprehensive keyboard shortcuts (`?`).

## Getting Started

### Local Guest Mode (zero config)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Optional: Enable Cloud Sync & Accounts (PostgreSQL + Auth.js)

```bash
docker compose up -d
cp .env.example .env.local
# Fill in AUTH_SECRET plus AUTH_GITHUB_* and/or AUTH_GOOGLE_* in .env.local
npm run db:push
npm run dev
```

## Scripts

```bash
npm run dev          # Start local development server
npm run typecheck    # Strict TypeScript check (tsc --noEmit)
npm run lint         # Run ESLint
npm run test         # Run Vitest unit test suite
npm run build        # Production build
npm run db:push      # Push Drizzle schema to PostgreSQL
npm run db:generate  # Generate Drizzle SQL migrations
npm run db:studio    # Open Drizzle Studio
```

## Roadmap

- **Phase 1 (Current):** Core MVP — modular layout, WCA timer + inspection, `cubing.js` scrambles & 2D/3D preview, penalties, IndexedDB persistence.
- **Phase 2:** Multi-session manager, full solve table, manual time entry, JSON import/export (including csTimer compatibility).
- **Phase 3:** Analytical dashboard with Apache ECharts (scatter plots + rolling trendlines, PB evolution, consistency histograms, sub-X targets).
- **Phase 4:** Cloud sync & accounts with PostgreSQL, Drizzle ORM, and Auth.js (seamless guest-to-account migration).
- **Phase 5:** Hardware support (Stackmat audio input, Bluetooth smart cubes) and advanced layout/theme customization.

## License

[MIT](./LICENSE)
