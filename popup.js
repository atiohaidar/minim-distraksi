const DEFAULTS = {
  enabled: true,
  coverHome: true,
  coverRelated: true,
  hideShorts: true,
  singleShort: true,
  hideEndscreen: true,
  hideComments: false,
  igCoverHome: true,
  igSingleReel: true,
  ttCoverFyp: true,
  ttSingleVideo: true,
  theme: "auto"
};

const CHECKBOX_KEYS = [
  "enabled",
  "coverHome",
  "coverRelated",
  "hideShorts",
  "singleShort",
  "hideEndscreen",
  "hideComments",
  "igCoverHome",
  "igSingleReel",
  "ttCoverFyp",
  "ttSingleVideo"
];

const controlsEl = document.getElementById("controls");
const themeButtons = document.querySelectorAll(".theme-btn");

function updateUI(settings) {
  CHECKBOX_KEYS.forEach((key) => {
    const el = document.getElementById(key);
    if (el) el.checked = Boolean(settings[key]);
  });

  controlsEl.classList.toggle("disabled", !settings.enabled);

  themeButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.theme === settings.theme);
  });
}

chrome.storage.sync.get(DEFAULTS, (stored) => {
  const current = { ...DEFAULTS, ...stored };
  updateUI(current);
});

CHECKBOX_KEYS.forEach((key) => {
  const el = document.getElementById(key);
  if (!el) return;
  el.addEventListener("change", () => {
    const value = el.checked;
    chrome.storage.sync.set({ [key]: value });
    if (key === "enabled") {
      controlsEl.classList.toggle("disabled", !value);
    }
  });
});

themeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const theme = btn.dataset.theme;
    chrome.storage.sync.set({ theme });
    themeButtons.forEach((b) => b.classList.toggle("active", b.dataset.theme === theme));
  });
});
