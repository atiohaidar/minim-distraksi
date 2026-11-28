(() => {
  const DEFAULTS = {
    enabled: true,
    ttCoverFyp: true,
    ttSingleVideo: true,
    theme: "auto"
  };

  let settings = { ...DEFAULTS };
  let lastPath = "";

  function getRoute() {
    const path = window.location.pathname;
    if (path === "/" || path === "" || path.startsWith("/foryou") || path.startsWith("/explore")) {
      return "fyp";
    }
    return "other";
  }

  function applyClasses() {
    const root = document.documentElement;
    if (!root) return;

    const active = Boolean(settings.enabled);
    const route = getRoute();

    root.setAttribute("data-md-tt-route", route);
    root.classList.toggle("md-tt-cover-fyp", active && Boolean(settings.ttCoverFyp));
    root.classList.toggle("md-tt-single-video", active && Boolean(settings.ttSingleVideo));

    if (settings.theme && settings.theme !== "auto") {
      root.setAttribute("data-md-theme", settings.theme);
    } else {
      root.removeAttribute("data-md-theme");
    }
  }

  function pauseHiddenVideos() {
    const list = document.getElementById("column-list-container");
    if (!list) return;

    const active = Boolean(settings.enabled);
    const route = getRoute();
    const fypCovered =
      active &&
      settings.ttCoverFyp &&
      route === "fyp" &&
      !document.documentElement.classList.contains("md-tt-reveal-fyp");

    if (fypCovered) {
      list.querySelectorAll("video").forEach((v) => {
        if (!v.paused) {
          try {
            v.pause();
          } catch (_) { }
        }
      });
    } else if (active && settings.ttSingleVideo) {
      list
        .querySelectorAll('article[data-e2e="recommend-list-item-container"]:not([data-scroll-index="0"]) video')
        .forEach((v) => {
          if (!v.paused) {
            try {
              v.pause();
            } catch (_) { }
          }
        });
    }
  }

  function focusSearch() {
    const input =
      document.querySelector('input[data-e2e="search-user-input"]') ||
      document.querySelector('input[type="search"]') ||
      document.querySelector('input[placeholder*="Search"], input[placeholder*="Cari"]');
    if (input) {
      input.focus();
      input.select();
      return;
    }
    const searchBtn = document.querySelector('[data-e2e="nav-search"], button[aria-label*="Search"]');
    if (searchBtn) searchBtn.click();
  }

  function createFypCover() {
    const box = document.createElement("div");
    box.className = "md-social-cover";
    box.dataset.mdCoverType = "tt-fyp";
    box.innerHTML = `
      <span class="md-cover-badge">Minim Distraksi • TikTok</span>
      <h2 class="md-cover-title">Lagi mau cari apa di TikTok?</h2>
      <p class="md-cover-desc">FYP ditutup biar nggak kejebak scroll. Langsung search aja apa yang kamu butuhkan.</p>
      <div class="md-btn-row">
        <button type="button" class="md-btn" data-md-action="focus-search">Fokus ke Search</button>
        <button type="button" class="md-btn md-btn-ghost" data-md-action="reveal-fyp">Tampilkan 1 video</button>
      </div>
    `;

    box.querySelector('[data-md-action="focus-search"]').addEventListener("click", focusSearch);
    box.querySelector('[data-md-action="reveal-fyp"]').addEventListener("click", () => {
      document.documentElement.classList.add("md-tt-reveal-fyp");
      box.remove();
    });

    return box;
  }

  function createRelatedCover() {
    const box = document.createElement("div");
    box.className = "md-social-cover";
    box.dataset.mdCoverType = "tt-related";
    box.innerHTML = `
      <span class="md-cover-badge">Minim Distraksi • TikTok</span>
      <h2 class="md-cover-title">Rekomendasi ditutup</h2>
      <p class="md-cover-desc">Bagian "You may like" ditutup biar tetap fokus. Tab Comments di atas tetap bisa dibuka ya.</p>
      <div class="md-btn-row">
        <button type="button" class="md-btn" data-md-action="open-comments">Buka Comments</button>
        <button type="button" class="md-btn md-btn-ghost" data-md-action="reveal-related">Tampilkan sementara</button>
      </div>
    `;

    box.querySelector('[data-md-action="open-comments"]').addEventListener("click", () => {
      const tabTexts = document.querySelectorAll('[data-testid="tux-web-tab-bar"] [data-testid="tux-web-text"]');
      for (const el of tabTexts) {
        if (/comment|komentar/i.test(el.textContent || "")) {
          const btn = el.closest("button");
          if (btn) btn.click();
          break;
        }
      }
    });

    box.querySelector('[data-md-action="reveal-related"]').addEventListener("click", () => {
      document.documentElement.classList.add("md-tt-reveal-related");
      box.remove();
    });

    return box;
  }

  function ensureUI() {
    const currentPath = window.location.pathname;
    if (currentPath !== lastPath) {
      lastPath = currentPath;
      document.documentElement.classList.remove("md-tt-reveal-fyp", "md-tt-reveal-related");
      applyClasses();
    }

    const active = Boolean(settings.enabled);
    const route = getRoute();
    const list = document.getElementById("column-list-container");

    if (!active) return;

    if (route === "fyp" && settings.ttCoverFyp && list) {
      const revealed = document.documentElement.classList.contains("md-tt-reveal-fyp");
      if (!revealed && !list.querySelector('.md-social-cover[data-md-cover-type="tt-fyp"]')) {
        list.prepend(createFypCover());
      }
    } else {
      document.querySelector('.md-social-cover[data-md-cover-type="tt-fyp"]')?.remove();
    }

    // Cover right-hand "You may like" tab container (keeps Comments tab untouched)
    const relatedTab = document.querySelector('[class*="DivRelatedTabContainer"]');
    if (settings.ttSingleVideo && relatedTab) {
      const revealed = document.documentElement.classList.contains("md-tt-reveal-related");
      if (!revealed && !relatedTab.querySelector('.md-social-cover[data-md-cover-type="tt-related"]')) {
        relatedTab.prepend(createRelatedCover());
      }
    } else {
      document.querySelector('.md-social-cover[data-md-cover-type="tt-related"]')?.remove();
    }

    pauseHiddenVideos();
  }

  function isInsideCommentOrDialog(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest(
        '[data-e2e="comment-list"], [data-e2e="search-comment-container"], [class*="Comment"], [class*="comment"], [role="dialog"], input, textarea'
      )
    );
  }

  function isSingleVideoLockActive() {
    return (
      Boolean(settings.enabled) &&
      Boolean(settings.ttSingleVideo) &&
      Boolean(document.getElementById("column-list-container"))
    );
  }

  // Block scrolling to next/prev TikTok video (while keeping comments panel scrollable)
  window.addEventListener(
    "wheel",
    (e) => {
      if (!isSingleVideoLockActive()) return;
      if (isInsideCommentOrDialog(e.target)) return;
      if (e.target instanceof Element && e.target.closest("#column-list-container, #main-content-video_detail")) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    { capture: true, passive: false }
  );

  window.addEventListener(
    "keydown",
    (e) => {
      if (!isSingleVideoLockActive()) return;
      if (!["ArrowDown", "ArrowUp", "PageDown", "PageUp"].includes(e.key)) return;
      if (
        e.target instanceof Element &&
        (e.target.closest("input, textarea, [contenteditable='true']") ||
          isInsideCommentOrDialog(e.target))
      ) {
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { capture: true }
  );

  applyClasses();

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      applyClasses();
      ensureUI();
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "sync") return;
      for (const [key, { newValue }] of Object.entries(changes)) {
        settings[key] = newValue;
      }
      applyClasses();
      ensureUI();
    });
  }

  let scheduled = false;
  function scheduleEnsure() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      ensureUI();
    });
  }

  function startObserver() {
    if (!document.body) return;
    ensureUI();
    const observer = new MutationObserver(scheduleEnsure);
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startObserver, { once: true });
  } else {
    startObserver();
  }
})();
