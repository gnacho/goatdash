# goatdash

<p align="center">
  <a href="README.md">English</a> |
  <a href="README.es.md">Español</a>
</p>

<p align="center">
  <a href="https://stats.cloudless.club"><img alt="Live demo" src="https://img.shields.io/badge/live%20demo-stats.cloudless.club-2b5884"></a>
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-blue.svg"></a>
  <img alt="Build: Vite" src="https://img.shields.io/badge/build-vite-5a5a5a">
  <img alt="Bundle" src="https://img.shields.io/badge/dependencies-0-2b5884">
</p>

<h3 align="center">A small, private dashboard for GoatCounter.</h3>
<h3 align="center">No cookies, no cloud, no framework, just static files.</h3>

<p align="center"><a href="https://stats.cloudless.club"><strong>Try the live demo →</strong></a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="https://goatdash.cloudless.club">Landing page</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="#installation">Run it locally</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/hero-en-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="assets/hero-en-light.png">
    <img alt="goatdash dashboard showing the main analytics view: five KPI cards, a traffic chart and the referrers card" src="assets/hero-en-light.png" width="800">
  </picture>
</p>

goatdash is a privacy-friendly dashboard for [GoatCounter](https://www.goatcounter.com/) analytics. It runs entirely in the browser: no framework, no CDN, just a few static files that talk to the GoatCounter v0 API. The sources are TypeScript under `src/`, compiled with Vite to the same plain files that get shipped.

## Why this stack?

- **No framework, no CDN**: the original loaded React, Recharts and Babel from unpkg. For a page that reads one JSON API and draws a few charts, that is weight it does not need. Plain TypeScript in `src/` compiled by Vite into a handful of static files: nothing to break when a CDN bumps a version.
- **No backend of my own**: goatdash speaks the GoatCounter API directly from the browser. There is no server to patch, no database to back up, no service to keep alive. Deployment is copying files.
- **GoatCounter as the backend**: a single lightweight binary with SQLite, privacy-first by design and trivial to self-host. The v0 API already exposes everything the dashboard shows: totals, pages, referrers, browsers, systems, sizes, locations, languages and campaigns.
- **No backend patch for multi-site**: GoatCounter resolves the site from the Host header, so each site lives at its own domain and the dashboard queries it there. One domain per site, all pointing at the same GoatCounter. The official binary does everything.
- **What I did not pick**: a backend of my own (another thing to maintain), a SaaS analytics product (the data would live on someone else's server), or the original's React stack (overkill for this).

## Features

- **Home with Plausible-style site cards**: a grid of cards (three per row) with the account and its subsites from `/api/v0/sites`. Each card shows unique visitors in the last 24h, an hourly sparkline and the trend vs the previous 24h. Sort by visitors or name, ascending or descending, and filter with a search box. Clicking a card opens that site's full dashboard; the house button in the topbar goes back home.
- **Per-token site scope**: the home lists only the sites the API key is allowed to read (`token.sites` from `/api/v0/me`), so each key can be restricted to a subset of sites.
- **Site precache**: after the active site loads, goatdash warms the cache for the other sites in the background, so switching sites is almost instant. It only fetches the essential endpoints and cancels if you switch.
- **Six KPI cards**: visits (with trend vs the previous period), daily average, top page, tracked paths, total events and active in the last hour, in a gapless grid. The figures say what GoatCounter actually counts: one visit per session and path, not pageviews, which the API does not expose. When the API caps the path list, the counter admits it with a `≥` instead of quoting a wrong number.
- **Top referrers by channel**: global referrers grouped into direct, search engines, campaigns and other sites, with a drill-down from each referrer to the pages it brought. Rows with an HTTP referrer keep a link to the source page.
- **Drill-down on every card**: pages to their referrers, browsers/systems/devices to versions, countries to regions, campaigns to their referrer URLs.
- **Choropleth world map**: countries shaded by visits with a square-root scale so small markets stay visible, plus hover tooltips, a gradient legend, zoom, pan and reset.
- **Grouped panels with tabs**: Sources (referrers/languages), Content (pages/campaigns), Devices (browsers/systems/sizes) and Location (map/list) live in four tabbed cards on a 6-column grid (devices 1/3, location 2/3), each expandable to a full-screen modal.
- **Rich date picker**: today, yesterday, realtime (60s auto-refresh with LIVE badge), 7d, 30d, 90d, 365d, month/year to date, all time or a custom range, with automatic chart grouping and a comparison toggle that overlays the previous period (dashed line).
- **Site settings editor**: the site domain, collect flags, ignored IPs and data retention, written via `PATCH /api/v0/sites/{id}`; read-only when the API key lacks the SiteUpdate permission.
- **More with a newer server**: if the server has the endpoints of the [gnacho/goatcounter](https://github.com/gnacho/goatcounter) fork, you also get sessions, bounce rate, entry and exit pages, channels (including AI assistants), reading time and scroll depth, goals with their steps, broken links and notes on the chart. goatdash checks this by itself; with the official GoatCounter these cards stay hidden and everything else works as usual.
- **Event filter**: one click narrows the dashboard to the paths GoatCounter marks as events, using `include_paths` and `path_by_name`.
- **CSV export**: one click exports the visible dataset of pages, referrers, browsers, systems, devices, location or campaigns.
- **Tri-state theme with anti-FOUC**: dark, light or auto, from the user menu and applied before paint by an external `theme.js` script that works with a strict `default-src 'self'` CSP.
- **Instant reloads**: a tiny service worker serves the app shell from the browser (stale-while-revalidate HTML, versioned assets cache-first), and API responses are cached per range, so a reload paints in milliseconds even on a slow connection.
- **Installable**: the release ships a web manifest and a service worker, so the browser installs it as an app that runs without the address bar. The menu has an install entry that uses the browser prompt, with a Share path hint on iOS.
- **Language**: ES/EN/Auto UI, persisted in localStorage.
- **User menu with About**: the menu opens from your user chip and shows the version (1.0.39) and a link to the source.
- **Signed-in user in the topbar**: a chip with your avatar and email from `/api/v0/me`.
- **Demo mode**: one click loads the full dashboard with realistic sample data, no API key needed.
- **Polite to the API**: 60-second response cache, a small concurrent client that reads `X-Rate-Limit-Remaining` and `Retry-After` and adapts so it never exceeds the server limit, per-card retry and an "updated Xs ago" freshness indicator.
- **In-app update check**: the gear menu has "Check for updates" which force-checks the latest GitHub release and tells you if you are up to date or shows a link to the release notes.

## Screenshots

**Home: site cards with 24h visitors, sparkline and trend**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-sidebar-en-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="assets/screenshot-sidebar-en-light.png">
  <img alt="goatdash home with a grid of site cards, each showing 24h visitors, a sparkline and the trend" src="assets/screenshot-sidebar-en-light.png" width="800">
</picture>

**Referrers: top referrers grouped by channel with a drill-down**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-referrers-en-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="assets/screenshot-referrers-en-light.png">
  <img alt="Referrers card with the Direct, Search engines, Campaigns and Other sites channels, each listing its top referrers" src="assets/screenshot-referrers-en-light.png" width="800">
</picture>

**Countries: world map and top country list**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/geo-en-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="assets/geo-en-light.png">
  <img alt="Choropleth world map shaded by visit count next to a list of top countries" src="assets/geo-en-light.png" width="800">
</picture>

**Top pages: the expanded content panel with every tracked path**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-pages-en-dark.webp">
  <source media="(prefers-color-scheme: light)" srcset="assets/screenshot-pages-en-light.webp">
  <img alt="Expanded content panel listing the 21 top pages of the site with title, share bar, hit count and percentage, plus two event rows with an EVENT badge and a campaigns section below" src="assets/screenshot-pages-en-light.webp" width="420">
</picture>

## What to expect?

This is a personal project that I use every day, not a product. It is AGPL-3.0, and I answer issues and PRs at my own pace, with no SLA. With contributions or support it might grow faster, but I cannot promise anything.

## Installation

There is no install script and nothing to compile on the server: the release tarball is a handful of ready-to-serve static files. Put them on any static host and open the page. The manifest and the service worker are included, so the browser can install it as an app that runs without the address bar.

```sh
# Try it locally
python3 -m http.server 8000
# open http://localhost:8000
```

For multi-site, each site lives at its own domain, all pointing at the same GoatCounter, and GoatCounter resolves the site from the Host header. The dashboard is just static files served from its own domain and queries each site cross-origin. A minimal server block for the dashboard:

```
server {
  listen 80;
  server_name stats.example.com;

  root /var/www/goatdash;
  index index.html;

  # The index changes rarely; assets are versioned with ?v=N (see below).
  add_header Cache-Control "no-store";
}
```

Requirements: any static web server and a GoatCounter instance whose v0 API is reachable over HTTPS from the browser. No Docker, no Node and no build tools on the server: the release tarball contains plain static files.

### Cache busting

`index.html` loads its assets with a version query, for example `app.js?v=3`. On every deploy you must bump that number, or the browser keeps serving the previous JavaScript from its one hour cache and the dashboard breaks. If you serve the index with `Cache-Control: no-store`, the index itself is always fresh and only the versioned assets stay cached.

### Automatic updates

If you host goatdash on a Linux server with systemd, you can enable the weekly self-updater:

```sh
# Copy the updater files from the release to a location outside the web root
cp deploy/goatdash-update.sh /opt/goatcounter-dashboard/deploy/
cp deploy/goatdash-update.service /etc/systemd/system/
cp deploy/goatdash-update.timer /etc/systemd/system/

systemctl daemon-reload
systemctl enable --now goatdash-update.timer
```

The timer runs once a week, downloads the latest stable GitHub release (`v*`), verifies the SHA256 checksum against `checksums.txt`, backs up the current public folder and swaps it. The frontend also checks GitHub releases once a week and shows a small banner when a newer version is available.

### Site icons

A daily timer can read the icon each site declares and update the ones goatdash shows. It needs Python 3 and a GoatCounter SQLite database on the same server:

```sh
cp deploy/goatdash-favicons.py /opt/goatcounter-dashboard/deploy/
cp deploy/goatdash-favicons.service deploy/goatdash-favicons.timer /etc/systemd/system/

systemctl daemon-reload
systemctl enable --now goatdash-favicons.timer
systemctl start goatdash-favicons.service
```

The script writes `favicons.json` in the web root. If a site cannot be read, its previous icon stays. With PostgreSQL, replace `--db` in the unit with the site names, for example `stats.example.com stats.example.org`. Without this timer, goatdash uses its bundled icons or asks each site for `/favicon.ico`.

### Content Security Policy

goatdash loads no inline scripts, so a strict `default-src 'self'` covers its own files. The one addition is `connect-src`: it must include every site domain the dashboard queries, because each site is its own origin. The refreshed site icons also need `img-src 'self' data:`.

## Configuration

goatdash has no config file. On first load the connect screen asks for two things:

- the **GoatCounter URL** of your site (for example `https://stats.cloudless.club`),
- an **API key** created in GoatCounter under your user, Settings, API tab, with at least Count and Read statistics permissions.

Both are kept in the browser's localStorage and only travel to your GoatCounter instance over HTTPS. Theme, language, selected site and date range are persisted the same way.

### Umami

goatdash can also read from [Umami](https://umami.is/) 3.6 or later. Enter the URL of Umami and an API key (Settings, API keys) in the same connection screen; goatdash recognises the key and lists every website its user can read. An API key acts as its user, so create it with a view-only one.

What changes with Umami:

- Every figure is **visitors**, because that is what the Umami API counts in its lists. GoatCounter counts visits, so the two will not match for the same site.
- Countries open into cities, browsers have no versions, and events are only a total.
- Site settings, notes, goals, sessions, and entry and exit pages are not available.
- A website that Umami lists but does not let the key read shows an error in its card, and the rest keep working.

With a Content Security Policy, `connect-src` only needs the Umami domain.

### Multi-site across domains

For several sites on one GoatCounter account, each site needs its own domain, and every domain points at the same GoatCounter. GoatCounter resolves the site from the Host header, which is core behavior, so the official binary is enough. The dashboard reads the site list from `/api/v0/sites` and queries each site at `https://<its-domain>/api/...`.

GoatCounter sends `Access-Control-Allow-Origin: *`, so the cross-origin requests work without a proxy. One honest detail: every cross-origin request that carries the `Authorization` header first triggers an `OPTIONS` preflight, so each API call is two round trips.

I proposed an `X-Goatcounter-Site` header upstream in [PR #915](https://github.com/arp242/goatcounter/pull/915). It would let a single origin serve every site, but goatdash does not need it. Until that lands, one domain per site is all it takes.

## Usage

Open the page and click **Try Demo** to explore with sample data, or enter your GoatCounter URL and API key to connect. With more than one site you land on the home: a card per site with its last-24h visitors, sparkline and trend; clicking a card opens the dashboard, and the house button goes back. The segmented control switches between today/7d/30d/90d/custom, and the gear menu holds refresh, theme, language and disconnect.

Click almost anything to drill down: a page shows its referrers, a referrer shows the pages it brought, a browser shows versions, a country shows regions, a campaign shows the referrer URLs. The refresh menu clears the cache and fetches everything again.

## Development

goatdash ships `index.html`, `styles.css` and a handful of JavaScript files compiled from the TypeScript sources in `src/`. The build (`npm run build`, Vite) keeps the historical filenames so the cache-bust query, the service worker and the server-side updater work unchanged; the compiled files are not committed. `npm run typecheck` runs `tsc --noEmit` in strict mode. Layout: the shared core (types, state, api, settings, i18n, utils) at the top level, `src/render/` (panels and chart), `src/bridge/` (entry points shared by several views) and the views themselves (`home`, `sites`, `params`, `dashboard`, ...). `src/main.ts` imports the whole graph and calls `boot()`. The demo data lives in `src/fixtures.ts` and mirrors the real API response shape.

```sh
npm install          # dev dependencies (TypeScript and Vite)
npm run typecheck    # tsc --noEmit, strict mode
npm run build        # writes app.js, theme.js, sw.js, fixtures.js and update-check.js
npm run check        # typecheck + build

# Serve the repo and open http://localhost:8000
python3 -m http.server 8000
```

The world map data in `assets/world-map.js` is a generated asset kept from the original project; the generator lives upstream in the `scripts/` folder of abhishekhsingh/goatcounter-dashboard and only needs to run when the country dataset changes.

## Thanks

goatdash would not look the way it does without [Abhishekh Singh's goatcounter-dashboard](https://github.com/abhishekhsingh/goatcounter-dashboard) (MIT): the layout, the drill-down pattern and the demo mode idea all come from there. The world map asset (`assets/world-map.js`) is kept verbatim from that project. The rest is a clean rewrite, but the reference deserves the credit.

## License

AGPL-3.0, see [LICENSE](LICENSE). The world map asset (`assets/world-map.js`) is kept verbatim from Abhishekh Singh's MIT project and remains MIT; its notice lives in [LICENSE.world-map](LICENSE.world-map).

Built by gnacho as a personal self-hosted project; issues and PRs are welcome.
