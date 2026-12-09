/**
 * Horizon V1 — homepage logic.
 *
 * - Wires the bare-mux transport, then registers the Ultraviolet service
 *   worker (scope = UV prefix). The SW intercepts every request under
 *   /service/ and fetches it through the Bare server at /bare/.
 * - Search bar: a URL goes straight through the proxy; anything else is
 *   a search via the configured engine (Brave by default).
 * - Settings (style, engine, tab cloak, panic key, quick links) persist
 *   in localStorage.
 *
 * The style image is the homepage design (logo, V1, bar and gear are
 * baked in). This script only positions transparent functional overlays
 * over the baked-in bar/gear using the per-style geometry in styles.json.
 */

(function () {
  "use strict";

  var LS_KEY = "horizon.settings.v1";

  var ENGINES = {
    brave: { name: "Brave", template: "https://search.brave.com/search?q=%s" },
    duckduckgo: { name: "DuckDuckGo", template: "https://duckduckgo.com/?q=%s" },
    google: { name: "Google", template: "https://www.google.com/search?q=%s" },
    bing: { name: "Bing", template: "https://www.bing.com/search?q=%s" },
  };

  // Tab cloak presets: title + a small inline-SVG favicon.
  function svgIcon(bg, letter) {
    var svg =
      "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>" +
      "<rect width='64' height='64' rx='12' fill='" + bg + "'/>" +
      "<text x='32' y='42' font-family='Arial' font-size='30' font-weight='bold' fill='#fff' text-anchor='middle'>" +
      letter + "</text></svg>";
    return "data:image/svg+xml," + encodeURIComponent(svg);
  }
  var CLOAKS = {
    off: { title: "Horizon V1", icon: "/favicon.svg" },
    docs: { title: "Google Docs", icon: svgIcon("#4285f4", "D") },
    slides: { title: "Google Slides", icon: svgIcon("#f29900", "S") },
    classroom: { title: "Google Classroom", icon: svgIcon("#0f9d58", "C") },
    wikipedia: { title: "Wikipedia", icon: svgIcon("#333333", "W") },
    drive: { title: "Google Drive", icon: svgIcon("#f4b400", "G") },
    calculator: { title: "Calculator", icon: svgIcon("#5f6368", "÷") },
    campus: { title: "Infinite Campus", icon: svgIcon("#0b5fa5", "I") },
  };

  var DEFAULT_SETTINGS = {
    style: null, // null = manifest default
    engine: "brave",
    cloak: "off",
    panicKey: "`",
    panicUrl: "https://www.google.com",
    quickLinks: [
      { label: "YouTube", url: "https://www.youtube.com" },
      { label: "Google", url: "https://www.google.com" },
      { label: "Discord", url: "https://discord.com" },
      { label: "Reddit", url: "https://www.reddit.com" },
      { label: "Wikipedia", url: "https://www.wikipedia.org" },
    ],
  };

  function loadSettings() {
    try {
      var saved = JSON.parse(localStorage.getItem(LS_KEY) || "{}");
      var s = Object.assign({}, DEFAULT_SETTINGS, saved);
      if (!Array.isArray(s.quickLinks)) s.quickLinks = DEFAULT_SETTINGS.quickLinks;
      return s;
    } catch (e) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }
  function saveSettings() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(settings));
    } catch (e) {
      /* storage unavailable (private mode, etc.) — settings just won't persist */
    }
  }

  var settings = loadSettings();
  var manifest = null;
  var proxyReady = null;

  var bgEl = document.getElementById("bg");
  var searchBarEl = document.getElementById("searchBar");
  var searchInput = document.getElementById("searchInput");
  var searchGo = document.getElementById("searchGo");
  var gearBtn = document.getElementById("gearBtn");
  var quickLinksEl = document.getElementById("quickLinks");
  var overlay = document.getElementById("settingsOverlay");

  /* ---------------- proxy setup ---------------- */

  function initProxy() {
    if (proxyReady) return proxyReady;
    proxyReady = (async function () {
      if (!("serviceWorker" in navigator)) {
        throw new Error("Service workers are not supported in this browser.");
      }
      // Tell bare-mux which transport to use: the Bare client module,
      // pointed at our Bare server. The server URL must be absolute.
      var connection = new BareMux.BareMuxConnection("/baremux/worker.js");
      await connection.setTransport("/baremod/index.mjs", [
        location.origin + "/bare/",
      ]);
      // Register the Ultraviolet service worker under the UV prefix.
      // NOTE: do NOT await navigator.serviceWorker.ready here — `ready`
      // only resolves for a registration whose scope matches this page
      // ("/"), and ours is scoped to /service/, so it would hang
      // forever. Wait for the registration itself to become active.
      const registration = await navigator.serviceWorker.register("/sw.js", {
        scope: __uv$config.prefix,
      });
      await new Promise(function (resolve) {
        if (registration.active) return resolve();
        var worker = registration.installing || registration.waiting;
        if (!worker) return resolve();
        worker.addEventListener("statechange", function onChange() {
          if (worker.state === "activated") {
            worker.removeEventListener("statechange", onChange);
            resolve();
          }
        });
      });
    })();
    proxyReady.catch(function (err) {
      console.error("Horizon proxy failed to start:", err);
    });
    return proxyReady;
  }

  /* ---------------- search / navigation ---------------- */

  // A bare domain or full URL goes direct; anything else is a search.
  function resolveTarget(raw) {
    var q = (raw || "").trim();
    if (!q) return null;
    try {
      return new URL(q).href;
    } catch (e) {
      /* not a full URL — try as a domain */
    }
    try {
      var u = new URL("https://" + q);
      if (u.hostname.indexOf(".") !== -1) return u.href;
    } catch (e) {
      /* not a domain — fall through to search */
    }
    var engine = ENGINES[settings.engine] || ENGINES.brave;
    return engine.template.replace("%s", encodeURIComponent(q));
  }

  async function go(raw) {
    var target = resolveTarget(raw);
    if (!target) return;
    try {
      await initProxy();
    } catch (err) {
      alert("Horizon could not start the proxy. Please reload and try again.");
      return;
    }
    location.href = __uv$config.prefix + __uv$config.encodeUrl(target);
  }

  searchInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") go(searchInput.value);
  });
  searchInput.addEventListener("input", function () {
    searchInput.classList.toggle("has-value", searchInput.value.length > 0);
  });
  searchGo.addEventListener("click", function () {
    go(searchInput.value);
  });

  /* ---------------- styles ---------------- */

  function currentStyle() {
    if (!manifest) return null;
    var found = manifest.styles.find(function (s) {
      return s.id === settings.style;
    });
    if (found) return found;
    return (
      manifest.styles.find(function (s) {
        return s.id === manifest.default;
      }) || manifest.styles[0]
    );
  }

  function applyStyle() {
    var style = currentStyle();
    if (!style) return;
    bgEl.style.backgroundImage = 'url("/styles/' + style.file + '")';
    document.documentElement.style.setProperty("--accent", style.accent);
    // Overlay the functional search bar on the baked-in one.
    searchBarEl.style.left = style.bar.left + "%";
    searchBarEl.style.top = style.bar.top + "%";
    searchBarEl.style.width = style.bar.width + "%";
    searchBarEl.style.height = style.bar.height + "%";
    // Quick links sit just under the bar.
    quickLinksEl.style.top = style.bar.top + style.bar.height + 3.5 + "%";
    // Mark the active thumbnail in settings (if rendered).
    document.querySelectorAll(".style-thumb").forEach(function (el) {
      el.classList.toggle("active", el.dataset.styleId === style.id);
    });
  }

  /* ---------------- quick links ---------------- */

  function renderQuickLinks() {
    quickLinksEl.innerHTML = "";
    settings.quickLinks.forEach(function (link) {
      if (!link || !link.url) return;
      var a = document.createElement("a");
      a.textContent = link.label || link.url;
      a.href = "#";
      a.addEventListener("click", function (e) {
        e.preventDefault();
        go(link.url);
      });
      quickLinksEl.appendChild(a);
    });
  }

  /* ---------------- tab cloak ---------------- */

  function applyCloak() {
    var cloak = CLOAKS[settings.cloak] || CLOAKS.off;
    document.title = cloak.title;
    var link = document.querySelector('link[rel="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = cloak.icon;
  }

  /* ---------------- panic key ---------------- */

  document.addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName ? e.target.tagName : "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable) return;
    if (overlay.hidden === false) return; // don't fire while settings are open
    if (settings.panicKey && e.key === settings.panicKey) {
      location.href = settings.panicUrl || "https://www.google.com";
    }
  });

  /* ---------------- about:blank cloak ---------------- */

  function openAboutBlank() {
    var win = window.open("about:blank", "_blank");
    if (!win) {
      alert("Pop-up blocked — allow pop-ups for Horizon and try again.");
      return;
    }
    win.document.write(
      "<!DOCTYPE html><html><head><title>Horizon V1</title>" +
        "<style>html,body{margin:0;height:100%;overflow:hidden;background:#000}" +
        "iframe{border:0;width:100vw;height:100vh;display:block}</style></head>" +
        "<body><iframe src='" + location.href + "'></iframe></body></html>"
    );
    win.document.close();
  }

  /* ---------------- settings panel ---------------- */

  function renderStyleGrid() {
    var grid = document.getElementById("styleGrid");
    grid.innerHTML = "";
    manifest.styles.forEach(function (style) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "style-thumb";
      btn.dataset.styleId = style.id;
      btn.title = style.name;
      var img = document.createElement("img");
      img.src = "/styles/" + style.file;
      img.alt = style.name;
      img.loading = "lazy";
      var label = document.createElement("span");
      label.textContent = style.name;
      btn.appendChild(img);
      btn.appendChild(label);
      btn.addEventListener("click", function () {
        settings.style = style.id;
        saveSettings();
        applyStyle();
      });
      grid.appendChild(btn);
    });
  }

  function renderEngines() {
    var list = document.getElementById("engineList");
    list.innerHTML = "";
    Object.keys(ENGINES).forEach(function (key) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pill" + (settings.engine === key ? " active" : "");
      btn.textContent = ENGINES[key].name + (key === "brave" ? " (default)" : "");
      btn.addEventListener("click", function () {
        settings.engine = key;
        saveSettings();
        renderEngines();
      });
      list.appendChild(btn);
    });
  }

  function renderQuickLinkEditor() {
    var editor = document.getElementById("quickLinkEditor");
    editor.innerHTML = "";
    settings.quickLinks.forEach(function (link, idx) {
      var row = document.createElement("div");
      row.className = "ql-row";
      var label = document.createElement("input");
      label.type = "text";
      label.className = "ql-label";
      label.value = link.label || "";
      label.placeholder = "Label";
      label.addEventListener("change", function () {
        settings.quickLinks[idx].label = label.value;
        saveSettings();
        renderQuickLinks();
      });
      var url = document.createElement("input");
      url.type = "text";
      url.value = link.url || "";
      url.placeholder = "https://example.com";
      url.addEventListener("change", function () {
        settings.quickLinks[idx].url = url.value;
        saveSettings();
        renderQuickLinks();
      });
      var del = document.createElement("button");
      del.type = "button";
      del.className = "ql-del";
      del.textContent = "×";
      del.setAttribute("aria-label", "Remove link");
      del.addEventListener("click", function () {
        settings.quickLinks.splice(idx, 1);
        saveSettings();
        renderQuickLinkEditor();
        renderQuickLinks();
      });
      row.appendChild(label);
      row.appendChild(url);
      row.appendChild(del);
      editor.appendChild(row);
    });
  }

  function openSettings() {
    renderStyleGrid();
    renderEngines();
    renderQuickLinkEditor();
    document.getElementById("cloakSelect").value = settings.cloak;
    document.getElementById("panicKey").value = settings.panicKey || "";
    document.getElementById("panicUrl").value = settings.panicUrl || "";
    applyStyle(); // refresh active thumbnail
    overlay.hidden = false;
  }
  function closeSettings() {
    overlay.hidden = true;
  }

  gearBtn.addEventListener("click", openSettings);
  document.getElementById("settingsClose").addEventListener("click", closeSettings);
  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) closeSettings();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !overlay.hidden) closeSettings();
  });

  document.getElementById("cloakSelect").addEventListener("change", function (e) {
    settings.cloak = e.target.value;
    saveSettings();
    applyCloak();
  });
  document.getElementById("panicKey").addEventListener("change", function (e) {
    settings.panicKey = e.target.value.trim();
    saveSettings();
  });
  document.getElementById("panicUrl").addEventListener("change", function (e) {
    var v = e.target.value.trim();
    settings.panicUrl = v || "https://www.google.com";
    saveSettings();
  });
  document.getElementById("addQuickLink").addEventListener("click", function () {
    settings.quickLinks.push({ label: "New link", url: "https://" });
    saveSettings();
    renderQuickLinkEditor();
    renderQuickLinks();
  });
  document.getElementById("aboutBlankBtn").addEventListener("click", openAboutBlank);

  /* ---------------- boot ---------------- */

  fetch("/styles.json")
    .then(function (r) {
      return r.json();
    })
    .then(function (data) {
      manifest = data;
      applyStyle();
      renderQuickLinks();
      applyCloak();
      initProxy(); // warm up the service worker in the background
    })
    .catch(function (err) {
      console.error("Horizon could not load styles.json:", err);
    });
})();
