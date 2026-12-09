/**
 * Horizon V1 — server
 * -------------------
 * Express serves the homepage and the Ultraviolet client files.
 * A TompHTTP Bare server handles the actual fetching of remote sites
 * (the service worker talks to it at /bare/).
 *
 * Request routing happens at the raw HTTP-server level, NOT through
 * Express middleware, because the Bare server matches on the full
 * request URL (req.url must still start with "/bare/").
 */

const http = require("node:http");
const path = require("node:path");

const express = require("express");
const compression = require("compression");
const { createBareServer } = require("@tomphttp/bare-server-node");
const { uvPath } = require("@titaniumnetwork-dev/ultraviolet");
const { bareModulePath } = require("@mercuryworkshop/bare-as-module3");

const PORT = process.env.PORT || 8080;
const HOST = process.env.HOST || "0.0.0.0";

const app = express();

// gzip/deflate everything we serve — one of the easy speed wins.
app.use(compression());

// Style images: immutable-ish, cache for a day (they are large photos).
app.use(
  "/styles/",
  express.static(path.join(__dirname, "styles"), {
    maxAge: "1d",
    immutable: true,
  })
);

// bare-mux SharedWorker + bare-as-module3 transport, used by the
// homepage to tell the service worker how to reach the Bare server.
app.use(
  "/baremux/",
  express.static(
    path.join(
      __dirname,
      "node_modules",
      "@mercuryworkshop",
      "bare-mux",
      "dist"
    )
  )
);
app.use("/baremod/", express.static(bareModulePath));

// Ultraviolet client files (uv.bundle.js, uv.config.js, uv.client.js,
// uv.handler.js, uv.sw.js, sw.js) served from the package at the root,
// exactly where uv.config.js expects them.
app.use(express.static(uvPath, { maxAge: "1d" }));

// Homepage + frontend assets.
app.use(express.static(path.join(__dirname, "public"), { maxAge: "1h" }));

// The Bare server. `directory` is the URL prefix it answers on —
// it must start and end with "/".
// NOTE: the bare server's default connection limit is 10 requests
// per minute per IP, which a single normal page load (HTML + CSS +
// JS + images + API calls) blows past in seconds. Horizon is a
// personal proxy, so raise it to 100/min/IP — still a real guard
// against abuse, but it no longer breaks ordinary browsing.
const bare = createBareServer("/bare/", {
  logErrors: true,
  connectionLimiter: { maxConnectionsPerIP: 100, windowDuration: 60, blockDuration: 30 },
});

// Raw HTTP server so Bare routing sees the untouched request URL.
const server = http.createServer();

server.on("request", (req, res) => {
  if (bare.shouldRoute(req)) {
    bare.routeRequest(req, res).catch((err) => {
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "text/plain" });
      }
      res.end("Bare server error: " + (err && err.message ? err.message : err));
    });
    return;
  }
  app(req, res);
});

// WebSocket upgrades (proxied sites that use WebSockets go through here).
server.on("upgrade", (req, socket, head) => {
  if (bare.shouldRoute(req)) {
    bare.routeUpgrade(req, socket, head).catch(() => socket.destroy());
  } else {
    socket.destroy();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Horizon V1 running at http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
  console.log(`Bare server at /bare/ — Ultraviolet prefix /service/`);
});
