# Tetris // Nexus

Futuristic 100-level Tetris built with zero external runtime dependencies (100% offline-capable), packaged for Web, Android, and Desktop (Windows PC / macOS / Linux).

## Features
- **100 Levels** (`Lv 1–100`) with smooth accelerating speed curve, level-select slider, quick biome jump buttons, and Level 100 completion victory.
- **10 Dynamic Biomes** changing every 10 levels — shifting both the animated ambient background canvas and the full 7-tetromino tile color palette:
  1. Lv 1–10: Arctic Orbital
  2. Lv 11–20: Emerald Bio-Dome
  3. Lv 21–30: Solar Foundry
  4. Lv 31–40: Cobalt Drift
  5. Lv 41–50: Titanium Dusk
  6. Lv 51–60: Deep Trench
  7. Lv 61–70: Crimson Relay
  8. Lv 71–80: Jade Zenith
  9. Lv 81–90: Quantum Frost
  10. Lv 91–100: Supernova Core
- **4 Difficulty Levels**: `Relaxed`, `Classic`, `Pro`, `Apex` (adjusts speed multiplier, lock delay, AI speed/skill, and score multiplier).
- **Pause System**: Header Pause button, `P` / `Esc`, and Android hardware back button support.
- **Single & Multiplayer Modes**:
  - **Solo Climb** (1–100 levels)
  - **VS AI Rival** (live heuristic AI opponent playing side-by-side with garbage line attacks)
  - **2P Local VS** (split-screen shared keyboard: P1 `WASD` / `Q` / `E` / `Space`, P2 `Arrows` / `/` / `Shift` / `Enter`)
- **Player Profiles** (persisted locally via `localStorage`): Create, switch, edit, or delete profiles with custom callsign, geometric SVG emblem, badge color, XP & Pilot Rank progression, stats, and recent mission history.

## Project Structure
- `web/` — Source HTML, CSS, and JS (`index.html`, `styles.css`, `game.js`).
- `scripts/bundle.py` — Validates syntax/DOM IDs and compiles single-file `dist/tetris-nexus.html`.
- `android/` — Native Android Gradle WebView wrapper (`com.tetrisnexus.app`).
- `desktop/` — Electron desktop app (`main.js`, `package.json`, `icon.png`, `www/`).
- `.github/workflows/release.yml` — Automated builds for Android APK, Windows `.exe`, macOS `.dmg`, and Linux `.AppImage`.

## Packaging Commands

### Android APK
```bash
cd android
gradle --no-daemon assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk
```

### Desktop (Linux / Windows / macOS)
```bash
cd desktop
npm install
npm run dist:linux   # Builds AppImage + zip on Linux
npm run dist:win     # Builds NSIS installer + portable .exe (Windows runner recommended)
npm run dist:mac     # Builds .dmg + .zip for arm64 & x64 (must be run on macOS)
```
