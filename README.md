# Horizon V1

A fast, modern "rewrites everything" web proxy — built fresh on
[Ultraviolet](https://github.com/titaniumnetwork-dev/Ultraviolet) +
[TompHTTP Bare Server](https://github.com/tomphttp/bare-server-node),
with a Sunset colour scheme and 16 switchable styles.

Type a URL (or a search) into the bar. The server fetches the site for
you and sends it back through the proxy: page links, images,
stylesheets, scripts, and runtime requests (`fetch`, `XMLHttpRequest`,
WebSocket) are all rewritten by the Ultraviolet service worker and
routed through the Bare server.

## Run it locally

```sh
npm install
npm start
```

Then open <http://localhost:8080/>.

## Run it on Replit

1. Create a new Replit (or import this folder from GitHub).
2. Replit detects Node.js from `package.json`. The `.replit` file in this
   project already runs `npm install && npm start` for you.
3. Press **Run**. Replit gives you a public URL — open it and Horizon
   loads.
4. Note: Replit's free tier sleeps when idle, so the first load after a
   while can take a few seconds to wake up.

## Run it from a flash drive (Windows)

Copy this whole folder onto the drive, plug it into any Windows PC and
double-click **`start.bat`**. That's it — one double-click.

- The drive carries a portable Node.js 24 (`portable/node.zip`, official
  build from nodejs.org). `start.bat` unpacks it once on first run, so
  the PC does not need Node.js installed. If the PC already has Node.js,
  that works too.
- First run also does `npm install` (needs internet once); after that it
  starts instantly offline.
- `start.bat` waits for the server, then opens
  <http://localhost:8080/> in your browser. Close the "Horizon V1
  server" window to stop it.

**Honest note:** this is one click, not zero-click auto-start. Windows
blocks auto-run from USB drives, so nothing on a flash drive can boot
itself when plugged in. Plug in, double-click, done.

macOS / Linux: the bundled Node.js zip is Windows-only. Install Node.js
from <https://nodejs.org> and run `sh start.sh` instead.

## Settings (gear, top-right)

All five settings work and are saved in your browser (localStorage):

1. **Style** — all 16 styles, with previews. To add a new style later,
   drop its image into the `styles/` folder and add one entry to
   `public/styles.json` (file, name, accent colour, and the search-bar
   position on the image).
2. **Search engine** — Brave (default), DuckDuckGo, Google, Bing.
3. **Tab cloak** — disguise the tab as Google Docs, Google Classroom,
   Wikipedia, or Google Drive (title + favicon).
4. **Panic key** — one keypress jumps to a safe site instantly. Set the
   key and the destination yourself (default: backtick → Google).
5. **Quick links** — the shortcut chips under the search bar. Add,
   rename, or remove them.

There is also an **about:blank** button: it opens Horizon inside a
blank tab, so the tab itself looks empty.

## How it works

- `server.js` — Express serves the homepage and the Ultraviolet client
  files; a Bare server at `/bare/` does the fetching. Routing happens
  at the raw HTTP-server level so the Bare server sees the untouched
  request URL. WebSocket upgrades are routed to Bare too.
- `public/horizon.js` — sets up the bare-mux transport (pointing at
  `/bare/`), registers the Ultraviolet service worker, and handles the
  search bar, styles, and settings.
- `public/styles.json` — the style manifest: 16 styles, each with its
  accent colour and the position of the search bar baked into its image.
  The homepage overlays a real transparent input on the baked-in bar —
  no second logo or bar is ever drawn.

## Honest limits

- Modern heavy sites (especially ones with aggressive bot checks or
  unusual login flows) may still partially break. Simple and most
  everyday sites work; complex web apps are a best-effort.
- This fetches arbitrary URLs through your server. Run it on
  `localhost` or behind authentication if you expose it publicly —
  an open proxy will be found and abused.
- The service worker needs a secure context: `localhost` or HTTPS.
  Plain `http://` on a non-localhost host will not work.
- The Bare server rate-limits each IP to 100 requests/minute (raised
  from its 10/minute default, which a single page load would trip).
  That is still a guard against abuse on a public deployment — lower
  it again if you share the link widely.
