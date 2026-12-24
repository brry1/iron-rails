# Iron Rails — North America Railway Board Game PWA

A zero-build, offline-playable railway route-building board game built with pure HTML5, CSS3, modular ES6 JavaScript, and an interactive inline SVG map.

## What's Inside
- **36 cities** across Canada and the United States
- **100 routes** (single and parallel double tracks, lengths 1–6)
- **30 destination tickets** (4–22 points)
- **3 modes:** Solo vs AI, local Pass & Play, and a Tabletop Score Calculator
- **Offline-first PWA:** Service worker precaches every runtime asset for offline play, with automatic `localStorage` saves

## Play & Install Offline (iPad, Phone, or Desktop)
1. Open **`https://brry1.github.io/iron-rails/`** in Safari (iPad/iPhone) or Chrome/Edge (Android/desktop).
2. Add it to your Home Screen:
   - **Safari (iPad/iPhone):** tap **Share (↑) → Add to Home Screen**
   - **Chrome (Android/desktop):** tap **⋮ → Add to Home screen / Install app**
3. Launch **Iron Rails** once while online so [sw.js](sw.js) caches the app for offline play.

When a new update is pushed to `main`, reopen the app while online so it fetches the updated service worker cache.

## Local Development
No build step or package manager is required. From the project folder, run:

```bash
python3 -m http.server 8080
```

Or run `./run.sh` (starts a local static server on port `8080`).

## Controls & Rules
- **Map:** Drag with 1 finger to pan, pinch with 2 fingers to zoom, double-tap to zoom/reset, or tap **Reset Zoom**.
- **Color + Symbol Coding:** Every route color and train card displays a unique geometric symbol (`● ◆ ▲ ★ ■ ♥ ○ ✖`, `═` rail ties for gray/any routes, `✦` for Wild Locomotives).
- **Turn Actions (pick ONE):** Draw 2 train cards (face-up Locomotive ends draw immediately; 3+ face-up Locomotives auto-flush), Claim a route (`1=1, 2=2, 3=4, 4=7, 5=10, 6=15` pts), or Draw destination tickets (3 dealt, keep ≥ 1; starting hand keeps ≥ 2).
- **End Game:** Final round triggers when any player has **≤ 2 trains** left (start with 45). Scores include route points, completed/failed tickets, and **+10 Longest Continuous Path**.

## Contributing & Guardrails
Read [AGENTS.md](AGENTS.md) before making changes. It defines the strict privacy, originality, offline PWA, and safe vibe-coding rules for this repository.
