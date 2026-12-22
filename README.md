# MUGEN & Mugen Premium

A polished, local-first personal operating system uniting a printable **Bullet-Journal Habit Tracker**, **Rich Block Notes**, and an animated **Focus Timer & Analytics Studio**, built with **React + Vite + TypeScript + Tailwind CSS**. Works offline as an installable PWA, Android app, and Electron desktop app with `localStorage` + `IndexedDB` persistence and Firebase Cloud Sync.

- **MUGEN** (`EDITION=funky`, default): Classic bullet-journal aesthetic.
- **Mugen Premium** (`VITE_EDITION=premium`): Quiet-luxury edition featuring **Obsidian** & **Ivory** flagship themes, 5 curated accents, local `Fraunces` + `Plus Jakarta Sans` + `JetBrains Mono` typography, Command Palette (`⌘K`), Zen Focus Orb, and native Android/Desktop polish.

## Screenshots

- *MUGEN (Funky Edition)* — Bullet-journal 12-column dashboard, botanical streaks, and pastel header strips.
- *Mugen Premium* — Obsidian & Ivory themes, Today bento overview, Focus Orb, and Monthly Recap cards.

## Features

- **Bullet-Journal Sheet Aesthetic**: 12-column dense dashboard sheet with pastel header strips, week-tinted columns (`W1` pink, `W2` orange, `W3` yellow, `W4` blue, `W5` purple, `W6` grey spillover), rounded SVG donuts, custom botanical SVGs, and Light / Dark / Auto themes + 3 accent palettes.
- **Global Controls**: Month/year navigation, `Today` jump, editable title/name/tagline, Mon/Sun week start, date formats, Undo/Redo stack (`Ctrl+Z` / `Ctrl+Y`), Heatmap view toggle, and copy-habits-from-previous-month prompt.
- **Summary Bar**: Big day badge, Daily/Weekly/Monthly SVG donuts with `On track` / `Behind` pace pills, Mood of the Month card, and This Month highlights (best streak, 100% days, avg sleep).
- **Top Habits & Daily Activity**: Top 4 habits (supports >100% when exceeding goal), week-colored daily bar chart with count, `%` / `✓`, plant growth icons (`seed → sprout → plant → tree`), multi-stage **Today's Bloom**, IndexedDB monthly vision image uploader with pan/zoom canvas cropper, and bulk goal input.
- **Daily Habits Grid**: 15+ customizable rows (13 prefilled + 2 blank + add/delete/archive/drag-reorder/emoji & color picker/build vs. quit habit type), click-drag multi-cell painting, rest/skip day state (`—`) that preserves streaks, keyboard arrow + `Space`/`S` navigation, per-day notes & gratitude, and live progress/streak panel.
- **Mood, Weather & Sleep**: Emoji popover pickers, color-coded sleep cells with guide legend, frequency tables, Mood & Weather overview donuts, lined reflection notes, and auto-generated correlation insights (editable & dismissible).
- **Weekly & Monthly Trackers**: Week 1–5 + Extra Habits columns (8 editable tasks each), 14-goal two-column checklist, and Monthly Learning lined notes with sprout bullets.
- **Smart Stats, Gamification & Data Safety**: Level/XP bar, badges, Monthly Review card with month-over-month trend, browser reminders, "Log yesterday" nudge, daily auto-backups with restore, JSON export/import, CSV export, PNG export, and A3 landscape single-page print PDF.
- **Responsive**: Desktop dense sheet (`1440px`), 2-column tablet reflow (`768px`), and mobile stacked layout (`375px`) with sticky bottom "Today" quick-check sheet.

## Run Locally

```bash
npm install
npm run dev
```

## Test & Lint

```bash
npm test
npm run lint
```

## Build for Production

```bash
npm run build
npm run preview
```

## Deploy

The `npm run build` command outputs static files in `dist/`. You can deploy `dist/` to any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages, or Nginx) with HTTPS enabled for PWA installation and browser notifications.

## Download & Windows Install

- **Windows (Microsoft Store — Recommended):** Install **Mugen Premium** from the Microsoft Store (signed by Microsoft, automatic Store updates, no SmartScreen warning).
- **Windows (Direct Download — NSIS Installer / Portable):** Download `MugenPremium-Setup-<version>-x64.exe` (or `-arm64.exe`) or `MugenPremium-Portable-<version>-x64.exe` from **GitHub Releases**.
  - **Portable mode:** Create an empty `portable.dat` file next to the `.exe` to store all user data in a local `./data` folder beside the executable.
  - **SmartScreen notice on unsigned builds:** If Windows SmartScreen displays *"Windows protected your PC"*, click **More info** → **Run anyway** (only for releases downloaded directly from this repository).
