# AGENTS.md — Iron Rails Project Guardrails

This is a **public, kid-friendly, open web project** hosted on GitHub Pages. Every AI agent and contributor working in this repository MUST follow these rules on every change.

## 1. Public Repository — Privacy & Personal Info Rules (STRICT)
- **Never commit personal information** anywhere in code, comments, data files, tests, docs, or commit messages. This includes:
  - Real names (including player, family, or friend names)
  - Email addresses (keep Git commits on a `users.noreply.github.com` address)
  - Phone numbers, street/home/school addresses, birthdates, or personal locations
  - Social media handles, personal photos, or personal links
  - Private network / LAN / VPN IP addresses
  - Local computer usernames or absolute machine folder paths
  - API keys, tokens, passwords, cookies, or secrets
- Always use generic names (`Player 1`, `Player 2`) or clearly fictional bot names in defaults, tests, and examples.
- If a user pastes personal info while asking for a feature, remind them this repo is public and replace it with a safe placeholder before committing.

## 2. Original Content — Copyright & Trademark Rules (STRICT)
- Keep **100% of code, SVG art, icons, audio, rules text, and maps original**.
- **Never copy** copyrighted artwork, logos, icons, sound effects, map scans, card art, or rulebook text from commercial board games or websites.
- **Never mention third-party board game brands, commercial titles, designer names, or publisher trademarks** in titles, UI text, metadata, comments, docs, or commit messages. Describe Iron Rails only as an original railway route-building board game.
- **No third-party trackers or external dependencies:** Do not add external CDN scripts, web fonts, external images, analytics, ads, or social embeds. Everything stays self-contained, kid-safe, and offline-capable.

## 3. iPad & Offline PWA Rules
- Whenever editing any cached app file (`index.html`, `styles.css`, `manifest.json`, `icons/*`, or `js/*`), **bump `CACHE_NAME` in `sw.js`** (for example, `iron-rails-v9` → `iron-rails-v10`) so installed iPad Home Screen apps pick up the update.
- Keep `PRECACHE_URLS` in `sw.js` in sync with runtime app files on disk (do not add `AGENTS.md`, `README.md`, or config files to `PRECACHE_URLS`).
- Always use **relative paths** (`./...`), never leading-slash root paths (`/...`), so GitHub Pages subpath hosting (`/iron-rails/`) always works.
- If changing map city/route IDs or saved-game structure, **bump `SAVE_KEY` in `js/storage.js`** so old browser saves cannot crash the updated app.

## 4. Safe Vibe-Coding & Verification Checklist
- Keep changes fun, readable, and kid-friendly. Keep the app playable after every change.
- For large or experimental ideas, **create a feature branch** first so the live iPad version on `main` stays working until tested.
- Before committing or pushing, verify:
  1. `node --check` passes on `sw.js` and every modified file under `js/`.
  2. `manifest.json` parses as valid JSON.
  3. Every entry in `PRECACHE_URLS` (`sw.js`) exists on disk.
  4. No personal info, secrets, local paths, or third-party game trademarks were introduced.
  5. Git author email uses the GitHub `noreply` address.
