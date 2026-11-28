(() => {
  const DEFAULTS = {
    enabled: true,
    coverHome: true,
    coverRelated: true,
    hideShorts: true,
    singleShort: true,
    hideEndscreen: true,
    hideComments: false,
    theme: "auto"
  };

  let settings = { ...DEFAULTS };

  function applyClasses() {
    const root = document.documentElement;
    if (!root) return;

    const active = Boolean(settings.enabled);
    root.classList.toggle("md-cover-home", active && Boolean(settings.coverHome));
    root.classList.toggle("md-cover-related", active && Boolean(settings.coverRelated));
    root.classList.toggle("md-hide-shorts", active && Boolean(settings.hideShorts));
    root.classList.toggle("md-single-short", active && Boolean(settings.singleShort));
    root.classList.toggle("md-hide-endscreen", active && Boolean(settings.hideEndscreen));
    root.classList.toggle("md-hide-comments", active && Boolean(settings.hideComments));

    if (settings.theme && settings.theme !== "auto") {
      root.setAttribute("data-md-theme", settings.theme);
    } else {
      root.removeAttribute("data-md-theme");
    }
  }

  function resetTemporaryReveals() {
    const root = document.documentElement;
    if (!root) return;
    root.classList.remove("md-reveal-related", "md-reveal-home");
  }

  function focusSearchBar() {
    const input =
      document.querySelector('input[name="search_query"]') ||
      document.querySelector("input#search");
    if (input) {
      input.focus();
      input.select();
    }
  }

  function createRelatedCover() {
    const box = document.createElement("div");
    box.className = "md-related-cover";
    box.innerHTML = `
      <span class="md-cover-badge">Minim Distraksi</span>
      <h3 class="md-cover-title">Rekomendasi ditutup</h3>
      <p class="md-cover-desc">Fokus sama video yang lagi ditonton aja. Solid cover — tanpa blur, ringan di GPU.</p>
      <div class="md-btn-row">
        <button type="button" class="md-btn md-btn-ghost" data-md-action="reveal-related">Tampilkan sementara</button>
      </div>
    `;
    box.querySelector('[data-md-action="reveal-related"]').addEventListener("click", () => {
      document.documentElement.classList.add("md-reveal-related");
    });
    return box;
  }

  function createRecoverBar() {
    const bar = document.createElement("div");
    bar.className = "md-recover-bar";
    bar.innerHTML = `
      <span>Rekomendasi sedang ditampilkan</span>
      <button type="button" class="md-btn" data-md-action="hide-related">Tutup lagi</button>
    `;
    bar.querySelector('[data-md-action="hide-related"]').addEventListener("click", () => {
      document.documentElement.classList.remove("md-reveal-related");
    });
    return bar;
  }

  function createHomeCover() {
    const box = document.createElement("div");
    box.className = "md-home-cover";
    box.innerHTML = `
      <span class="md-cover-badge">Minim Distraksi</span>
      <h2 class="md-cover-title">Lagi mau cari apa?</h2>
      <p class="md-cover-desc">Feed homepage ditutup biar kamu lebih sadar sama apa yang mau ditonton. Langsung search aja di atas.</p>
      <div class="md-btn-row">
        <button type="button" class="md-btn" data-md-action="focus-search">Fokus ke Search Bar</button>
        <button type="button" class="md-btn md-btn-ghost" data-md-action="reveal-home">Buka feed sementara</button>
      </div>
    `;
    box.querySelector('[data-md-action="focus-search"]').addEventListener("click", focusSearchBar);
    box.querySelector('[data-md-action="reveal-home"]').addEventListener("click", () => {
      document.documentElement.classList.add("md-reveal-home");
    });
    return box;
  }

  function ensureCovers() {
    // 1. Watch page sidebar (#related)
    const relatedContainers = document.querySelectorAll("ytd-watch-flexy #related");
    relatedContainers.forEach((container) => {
      if (!container.querySelector(":scope > .md-related-cover")) {
        container.prepend(createRelatedCover());
      }
      if (!container.querySelector(":scope > .md-recover-bar")) {
        container.prepend(createRecoverBar());
      }
    });

    // 2. Homepage feed cover
    const homePrimary = document.querySelector(
      'ytd-browse[page-subtype="home"] ytd-two-column-browse-results-renderer #primary'
    );
    if (homePrimary && !homePrimary.querySelector(":scope > .md-home-cover")) {
      homePrimary.prepend(createHomeCover());
    }
  }

  // Apply defaults immediately at document_start to prevent flash of recommendations
  applyClasses();

  // Load saved settings
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      applyClasses();
      ensureCovers();
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "sync") return;
      for (const [key, { newValue }] of Object.entries(changes)) {
        settings[key] = newValue;
      }
      applyClasses();
      ensureCovers();
    });
  }

  // Re-check covers on YouTube SPA navigation & DOM updates (debounced for low CPU usage)
  let scheduled = false;
  function scheduleEnsure() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      ensureCovers();
    });
  }

  window.addEventListener("yt-navigate-finish", () => {
    resetTemporaryReveals();
    scheduleEnsure();
  });

  function startObserver() {
    if (!document.body) return;
    ensureCovers();
    const observer = new MutationObserver(scheduleEnsure);
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function isSingleShortActive() {
    return (
      Boolean(settings.enabled) &&
      Boolean(settings.singleShort) &&
      window.location.pathname.startsWith("/shorts/")
    );
  }

  function isInsideScrollablePanel(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest(
        "ytd-engagement-panel-section-list-renderer, #anchored-panel, ytd-comments, #comments, tp-yt-paper-dialog, ytd-popup-container"
      )
    );
  }

  // Block mouse-wheel scrolling to next/prev Short (while allowing scrolling inside Comments/Panels)
  window.addEventListener(
    "wheel",
    (e) => {
      if (!isSingleShortActive()) return;
      if (isInsideScrollablePanel(e.target)) return;
      if (e.target instanceof Element && e.target.closest("ytd-shorts")) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    { capture: true, passive: false }
  );

  // Block ArrowDown / ArrowUp / PageDown / PageUp from switching Shorts
  window.addEventListener(
    "keydown",
    (e) => {
      if (!isSingleShortActive()) return;
      if (!["ArrowDown", "ArrowUp", "PageDown", "PageUp"].includes(e.key)) return;
      const target = e.target;
      if (
        target instanceof Element &&
        (target.closest("input, textarea, [contenteditable='true']") ||
          isInsideScrollablePanel(target))
      ) {
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { capture: true }
  );

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startObserver, { once: true });
  } else {
    startObserver();
  }
})();
