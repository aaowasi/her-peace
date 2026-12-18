# 12-Week Rhythm Tracker

A clean, static, zero-dependency 12-week habit & rhythm tracker built with plain HTML, CSS, and JavaScript. Data is saved locally in your browser using `localStorage`, and you can export/import backups as JSON.

## Features
- 4 customizable 12-week cycles
- 3 daily habits (click any name to rename)
- Interactive SVG weekly execution line chart with an 85% target line
- Clickable week pills (1–12)
- Floating theme switcher (Dark, Light, Journal)
- JSON export/import backup

## Deploy to GitHub & Cloudflare Pages
1. Unzip this folder.
2. Create a new repository on GitHub and upload `index.html`, `styles.css`, `app.js`, and `README.md`.
3. In Cloudflare Dashboard, go to **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
4. Select your GitHub repository.
5. Leave the **Build command** blank and set **Build output directory** to `/` (root).
6. Click **Save and Deploy** — your personal tracker is live!
