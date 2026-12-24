# Iron Rails — Railway Board Game PWA

A zero-build, offline-playable railway route-building board game built with pure HTML5, CSS3, modular ES6 JavaScript, and an interactive inline SVG map.

## Maps & Expansion Packs (2–5 Players)

### North America (36 cities, 100 routes)
- **Classic:** 30 destination tickets (deal 3, keep ≥ 2; draw 3, keep ≥ 1), **+10 Longest Continuous Path**.
- **1910 Rail Pack:** 35 new destination tickets (deal 3, keep ≥ 2; draw 3, keep ≥ 1), **+15 Most Completed Tickets** (replaces Longest Path).
- **Mega Rail:** 69 combined destination tickets (deal 5, keep ≥ 3; draw 4, keep ≥ 1), **+10 Longest Path** and **+15 Most Completed Tickets**.
- **Big Cities:** 35 hub-focused destination tickets connecting 7 major hubs (deal 4, keep ≥ 2; draw 4, keep ≥ 1), no end-game bonus.

### Europe (34 cities, 82 routes)
- **Classic Europe:** 6 Long + 40 Regular tickets (deal 1 Long + 3 Regular, keep ≥ 2; unkept opening tickets are removed from the game; draw 3 Regular, keep ≥ 1), **+10 Longest Path**, **+4 per unused Station** (3 Stations/player).
- **Grand Europe:** 6 Long + 56 Regular tickets, **+10 Longest Path** and **+15 Most Completed Tickets**, plus Stations.
- **Special Routes:** **Ferries** require the shown number of Wild Locomotives; **Tunnels** reveal 3 top deck cards after committing cards and may require extra matching or Wild cards (aborting returns all committed cards safely); **Stations** cost 1, 2, or 3 matching cards on an unoccupied city and borrow 1 adjacent opponent route for ticket scoring only (excluded from Longest Path). Includes one **8-space route** worth **21 points**.

### Japan Express (26 cities, 51 routes)
- **Bullet Network:** 32 destination tickets (deal 4, keep ≥ 2; draw 3, keep ≥ 1), **20 personal trains**, and a shared **16-car Bullet Train pool**.
- **Shared Bullet Lines:** Bullet routes cost 0 personal trains, award 0 route points, are usable by **every player** for destination tickets, and are excluded from Longest Path. When the shared pool is smaller than an unclaimed Bullet route, that route converts into a personal gray route (costing personal trains and scoring normally).
- **Dual End-Game Trigger:** Final round starts only when some player has **≤ 2 personal trains** **AND** either **≤ 2 Bullet cars** remain or no Bullet route can be claimed.
- **Bullet Contribution Bonus/Penalty:** End-game bonus/penalty based on player count with competition ranking for ties and **−20** for zero Bullet contribution.

## Features
- **3 modes:** Solo vs AI (2–5 players), local Pass & Play (2–5 players), and a Tabletop Score Calculator.
- **Offline-first PWA:** Service worker precaches every runtime asset for offline play, with automatic `localStorage` saves.

## Play & Install Offline (iPad, Phone, or Desktop)
1. Open **`https://brry1.github.io/iron-rails/`** in Safari (iPad/iPhone) or Chrome/Edge (Android/desktop).
2. Add it to your Home Screen:
   - **Safari (iPad/iPhone):** tap **Share (↑) → Add to Home Screen**
   - **Chrome (Android/desktop):** tap **⋮ → Add to Home screen / Install app**
3. Launch **Iron Rails** once while online so [sw.js](sw.js) caches the app for offline play.

When a new update is pushed to `main`, reopen the app while online (swipe-close and reopen once if needed) so it fetches the updated service worker cache.

## Local Development
No build step or package manager is required. From the project folder, run:

```bash
python3 -m http.server 8080
```

Or run `./run.sh` (starts a local static server on port `8080`).

## Controls & Rules
- **Map:** Drag with 1 finger to pan, pinch with 2 fingers to zoom, double-tap to zoom/reset, or tap **Reset Zoom**.
- **Color + Symbol Coding:** Every route color and train card displays a unique geometric symbol (`● ◆ ▲ ★ ■ ♥ ○ ✖`, `═` rail ties for gray/any routes, `✦` for Wild Locomotives, `›` for Bullet Lines).
- **Turn Actions (pick ONE):** Draw 2 train cards (face-up Locomotive ends draw immediately; 3+ face-up Locomotives auto-flush), Claim a route (`1=1, 2=2, 3=4, 4=7, 5=10, 6=15, 8=21` pts), Draw destination tickets, or (Europe) Build a Station.
- **End Game & Tiebreakers:** Standard North America and Europe games start with 45 trains and trigger final round at **≤ 2 trains**. Ties break by: Total Score → Completed Tickets → Unused Stations (Europe) → Longest Path holder (when active) → Bullet Contribution (Japan) → shared victory.

## Contributing & Guardrails
Read [AGENTS.md](AGENTS.md) before making changes. It defines the strict privacy, originality, offline PWA, and safe vibe-coding rules for this repository.
