(() => {
  const DEFAULTS = {
    enabled: true,
    igCoverHome: true,
    igSingleReel: true,
    theme: "auto"
  };

  let settings = { ...DEFAULTS };
  let lastPath = "";

  function getRoute() {
    const path = window.location.pathname;
    if (path === "/" || path === "") return "home";
    if (path === "/explore" || path === "/explore/") return "explore";
    if (path.startsWith("/reels") || path.startsWith("/reel/")) return "reels";
    return "other";
  }

  function applyClasses() {
    const root = document.documentElement;
    if (!root) return;

    const active = Boolean(settings.enabled);
    const route = getRoute();

    root.setAttribute("data-md-ig-route", route);
    root.classList.toggle("md-ig-cover-home", active && Boolean(settings.igCoverHome));
    root.classList.toggle("md-ig-single-reel", active && Boolean(settings.igSingleReel));

    if (settings.theme && settings.theme !== "auto") {
      root.setAttribute("data-md-theme", settings.theme);
    } else {
      root.removeAttribute("data-md-theme");
    }
  }

  function pauseHiddenVideos(container) {
    if (!container) return;
    container.querySelectorAll("video").forEach((v) => {
      if (!v.paused) {
        try {
          v.pause();
        } catch (_) {}
      }
    });
  }

  function createCover(type) {
    const box = document.createElement("div");
    box.className = "md-social-cover";
    box.dataset.mdCoverType = type;

    const isExplore = type === "explore";
    box.innerHTML = `
      <span class="md-cover-badge">Minim Distraksi • Instagram</span>
      <h2 class="md-cover-title">${isExplore ? "Explore ditutup" : "Feed Instagram ditutup"}</h2>
      <p class="md-cover-desc">Biar nggak auto-scrolling. Pakai Search atau DM aja sesuai tujuan kamu.</p>
      <div class="md-btn-row">
        <button type="button" class="md-btn" data-md-action="open-search">Buka Search</button>
        <button type="button" class="md-btn md-btn-ghost" data-md-action="reveal">Tampilkan sementara</button>
      </div>
    `;

    box.querySelector('[data-md-action="open-search"]').addEventListener("click", () => {
      const searchLink =
        document.querySelector('a[href="#"][role="link"] svg[aria-label="Search"]')?.closest("a") ||
        document.querySelector('svg[aria-label="Search"]')?.closest('[role="link"], a, button') ||
        document.querySelector('input[aria-label="Search input"], input[placeholder*="Search"]');
      if (searchLink) {
        if (searchLink.tagName === "INPUT") {
          searchLink.focus();
        } else {
          searchLink.click();
        }
      }
    });

    box.querySelector('[data-md-action="reveal"]').addEventListener("click", () => {
      document.documentElement.classList.add(
        isExplore ? "md-ig-reveal-explore" : "md-ig-reveal-home"
      );
      box.remove();
    });

    return box;
  }

  function enforceSingleReel() {
    if (!settings.enabled || !settings.igSingleReel || getRoute() !== "reels") return;

    const main = document.querySelector("main");
    if (!main) return;

    // Find all reel item containers that hold a Video player inside main
    const players = Array.from(main.querySelectorAll('div[aria-label="Video player"]'));
    if (players.length <= 1) return;

    // Find common list parent where each direct child represents 1 reel card
    const firstPlayer = players[0];
    let listParent = firstPlayer.parentElement;
    while (listParent && listParent !== main) {
      const childrenWithPlayer = Array.from(listParent.children).filter((child) =>
        child.querySelector('div[aria-label="Video player"], video')
      );
      if (childrenWithPlayer.length > 1) {
        // Pick the reel card actually visible in the viewport (avoid hiding the active one)
        const vh = window.innerHeight || 800;
        let activeIdx = 0;
        let bestVisible = -1;
        childrenWithPlayer.forEach((child, idx) => {
          const rect = child.getBoundingClientRect();
          const visibleHeight = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
          if (visibleHeight > bestVisible) {
            bestVisible = visibleHeight;
            activeIdx = idx;
          }
        });

        childrenWithPlayer.forEach((child, idx) => {
          if (idx !== activeIdx) {
            child.classList.add("md-ig-reel-hidden");
            pauseHiddenVideos(child);
          } else {
            child.classList.remove("md-ig-reel-hidden");
          }
        });
        break;
      }
      listParent = listParent.parentElement;
    }
  }

  function ensureUI() {
    const currentPath = window.location.pathname;
    if (currentPath !== lastPath) {
      lastPath = currentPath;
      document.documentElement.classList.remove("md-ig-reveal-home", "md-ig-reveal-explore");
      applyClasses();
    }

    const active = Boolean(settings.enabled);
    const route = getRoute();
    const main = document.querySelector("main");

    if (!active || !main) return;

    if (route === "home" && settings.igCoverHome) {
      const revealed = document.documentElement.classList.contains("md-ig-reveal-home");
      if (!revealed) {
        // Pause videos inside hidden feed articles
        main.querySelectorAll("article").forEach(pauseHiddenVideos);

        if (!main.querySelector('.md-social-cover[data-md-cover-type="home"]')) {
          main.prepend(createCover("home"));
        }
      }
    } else {
      document.querySelector('.md-social-cover[data-md-cover-type="home"]')?.remove();
    }

    if (route === "explore" && settings.igCoverHome) {
      const revealed = document.documentElement.classList.contains("md-ig-reveal-explore");
      if (!revealed) {
        // Pause auto-playing videos inside the hidden explore grid
        main.querySelectorAll('div[style*="--x-gridTemplateColumns"]').forEach(pauseHiddenVideos);

        if (!main.querySelector('.md-social-cover[data-md-cover-type="explore"]')) {
          // Place cover BELOW the search bar, right where the explore grid was
          const gridHolder = main.querySelector('div:has(> div[style*="--x-gridTemplateColumns"])');
          if (gridHolder && gridHolder.parentElement) {
            gridHolder.parentElement.append(createCover("explore"));
          } else {
            main.append(createCover("explore"));
          }
        }
      }
    } else {
      document.querySelector('.md-social-cover[data-md-cover-type="explore"]')?.remove();
    }

    if (route === "reels" && settings.igSingleReel) {
      enforceSingleReel();
    }
  }

  function isInsideScrollableDialog(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest('[role="dialog"], [role="menu"], nav, header, input, textarea')
    );
  }

  // Block scrolling to next/prev Reel on /reels/ (while keeping comments dialog scrollable)
  window.addEventListener(
    "wheel",
    (e) => {
      if (!settings.enabled || !settings.igSingleReel || getRoute() !== "reels") return;
      if (isInsideScrollableDialog(e.target)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { capture: true, passive: false }
  );

  window.addEventListener(
    "keydown",
    (e) => {
      if (!settings.enabled || !settings.igSingleReel || getRoute() !== "reels") return;
      if (!["ArrowDown", "ArrowUp", "PageDown", "PageUp"].includes(e.key)) return;
      if (
        e.target instanceof Element &&
        (e.target.closest("input, textarea, [contenteditable='true']") ||
          isInsideScrollableDialog(e.target))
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

  // React immediately to Instagram SPA navigation
  const origPushState = history.pushState;
  history.pushState = function (...args) {
    const res = origPushState.apply(this, args);
    scheduleEnsure();
    return res;
  };
  const origReplaceState = history.replaceState;
  history.replaceState = function (...args) {
    const res = origReplaceState.apply(this, args);
    scheduleEnsure();
    return res;
  };
  window.addEventListener("popstate", scheduleEnsure);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startObserver, { once: true });
  } else {
    startObserver();
  }
})();
