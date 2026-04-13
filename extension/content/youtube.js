const CONFIG = {
  MAX_VIDEOS: 6,
  REFRESH_COOLDOWN_MS: 5 * 60 * 1000,
  STORAGE_KEY_LAST_REFRESH: "yt_last_refresh",
};

// ─── State ────────────────────────────────────────────────────────────────────

let refreshBannerInjected = false;
let observer = null;
let lastPath = location.pathname;
let shortsBlockersAttached = false;

// ─── Utilities ────────────────────────────────────────────────────────────────

const isHome   = () => location.pathname === "/";
const isWatch  = () => location.pathname === "/watch";
const isSearch = () => location.pathname === "/results";
const isShorts = () => location.pathname.startsWith("/shorts");

function getLastRefresh() {
  return parseInt(localStorage.getItem(CONFIG.STORAGE_KEY_LAST_REFRESH) || "0", 10);
}
function setLastRefresh() {
  localStorage.setItem(CONFIG.STORAGE_KEY_LAST_REFRESH, Date.now().toString());
}
function getCooldownRemaining() {
  return Math.max(0, CONFIG.REFRESH_COOLDOWN_MS - (Date.now() - getLastRefresh()));
}
function formatTime(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
}

// ─── SHORTS — nuke every surface ─────────────────────────────────────────────

function killShorts() {
  // Left nav: guide entries linking to /shorts
  document.querySelectorAll(
    "ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer, ytd-guide-collapsible-entry-renderer"
  ).forEach((el) => {
    if (el.querySelector("a[href='/shorts']")) el.style.display = "none";
  });

  // Channel page tabs
  document.querySelectorAll(
    "tp-yt-paper-tab, yt-tab-shape, ytd-tab-renderer, [role='tab']"
  ).forEach((el) => {
    const text = (el.innerText || el.getAttribute("tab-title") || el.getAttribute("title") || "").trim().toLowerCase();
    if (text === "shorts") el.style.display = "none";
  });

  // Homepage shelves
  document.querySelectorAll("ytd-rich-section-renderer").forEach((el) => {
    el.style.display = "none";
  });

  // Reel items that leak into grid
  document.querySelectorAll("ytd-reel-item-renderer, ytd-reel-shelf-renderer").forEach((el) => {
    el.style.display = "none";
  });
}

// ─── HEADER — strip noise ─────────────────────────────────────────────────────

function cleanHeader() {
  const notif = document.querySelector("#notification-button, ytd-notification-topbar-button-renderer");
  if (notif) notif.style.display = "none";

  const voice = document.querySelector("#voice-search-button");
  if (voice) voice.style.display = "none";

  document.querySelectorAll("ytd-topbar-menu-button-renderer").forEach((el) => {
    const label = el.getAttribute("aria-label") || el.innerText || "";
    if (/create/i.test(label)) el.style.display = "none";
  });
}

// ─── HOMEPAGE — cap feed, inject banner ───────────────────────────────────────

function enforceVideoLimit() {
  const cards = document.querySelectorAll("ytd-rich-item-renderer");
  let shown = 0;

  cards.forEach((card) => {
    if (card.closest("ytd-rich-section-renderer")) return;

    if (shown < CONFIG.MAX_VIDEOS) {
      card.style.display = "";
      shown++;
    } else {
      card.style.display = "none";
    }
  });
}

function injectRefreshBanner() {
  if (refreshBannerInjected) return;

  const feed = document.querySelector("ytd-rich-grid-renderer");
  if (!feed || !feed.parentNode) return;

  const existing = document.getElementById("antiscroll-banner");
  if (existing) {
    refreshBannerInjected = true;
    return;
  }

  const banner = document.createElement("div");
  banner.id = "antiscroll-banner";
  banner.innerHTML = `
    <div class="as-banner-inner">
      <div class="as-rule"></div>
      <p class="as-title">and....that's your 6!</p>
      <p class="as-subtitle">no more scrolling.</p>
      <button id="antiscroll-refresh-btn" class="as-btn">
        <span class="as-btn-label">Refresh feed</span>
        <span class="as-btn-timer" style="display:none"></span>
      </button>
      <p class="as-hint">Use the search bar to find something specific ↑</p>
    </div>
  `;

  feed.parentNode.insertBefore(banner, feed.nextSibling);
  refreshBannerInjected = true;
  setupRefreshButton();
}

function setupRefreshButton() {
  const btn = document.getElementById("antiscroll-refresh-btn");
  const label = btn?.querySelector(".as-btn-label");
  const timer = btn?.querySelector(".as-btn-timer");
  if (!btn || !label || !timer) return;

  function tick() {
    const rem = getCooldownRemaining();
    if (rem > 0) {
      btn.disabled = true;
      btn.classList.add("as-btn--cooldown");
      label.style.display = "none";
      timer.style.display = "inline";
      timer.textContent = `Next refresh in ${formatTime(rem)}`;
    } else {
      btn.disabled = false;
      btn.classList.remove("as-btn--cooldown");
      label.style.display = "inline";
      timer.style.display = "none";
    }
  }

  btn.addEventListener("click", () => {
    if (getCooldownRemaining() > 0) return;
    setLastRefresh();
    location.href = "/";
  });

  tick();
  setInterval(tick, 1000);
}

// ─── WATCH PAGE ───────────────────────────────────────────────────────────────

function cleanWatchPage() {
  document.querySelectorAll("ytd-compact-video-renderer").forEach((el, i) => {
    el.style.display = i < CONFIG.MAX_VIDEOS ? "" : "none";
  });

  document.querySelectorAll("ytd-compact-autoplay-renderer").forEach((el) => {
    el.style.display = "none";
  });

  document.querySelectorAll(".ytp-ce-element").forEach((el) => {
    el.style.display = "none";
  });
}

// ─── SHORTS PAGE — hard block doomscroll ─────────────────────────────────────

function blockShortsEvent(e) {
  if (!isShorts()) return;

  const key = e.key;
  const blockedKey =
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "PageUp" ||
    key === "PageDown" ||
    key === " " ||
    key === "j" ||
    key === "k";

  if (e.type === "keydown" && !blockedKey) return;

  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation?.();
}

function attachShortsBlockers() {
  if (shortsBlockersAttached) return;
  shortsBlockersAttached = true;

  window.addEventListener("wheel", blockShortsEvent, { passive: false, capture: true });
  window.addEventListener("keydown", blockShortsEvent, true);
  window.addEventListener("touchmove", blockShortsEvent, { passive: false, capture: true });
}

function cleanShortsPage() {
  attachShortsBlockers();

  // Hide visible next/previous controls
  document.querySelectorAll(
    "#navigation-button-up, #navigation-button-down, [aria-label*='Next'], [aria-label*='Previous']"
  ).forEach((el) => {
    el.style.display = "none";
    el.style.pointerEvents = "none";
  });

  // Prevent reel container from scrolling
  document.documentElement.style.overflow = "hidden";
  document.body.style.overflow = "hidden";
}

// ─── SEARCH PAGE — leave intentional browsing alone ──────────────────────────

// ─── Master apply ─────────────────────────────────────────────────────────────

function applyRules() {
  killShorts();
  cleanHeader();

  if (isHome()) {
    enforceVideoLimit();
    injectRefreshBanner();
  } else if (isWatch()) {
    cleanWatchPage();
  } else if (isShorts()) {
    cleanShortsPage();
  }
}

// ─── Observer ─────────────────────────────────────────────────────────────────

function startObserver() {
  if (observer) observer.disconnect();

  let pending = false;
  observer = new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      applyRules();
      pending = false;
    });
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

// ─── SPA Navigation detection ─────────────────────────────────────────────────

function handleNavigation() {
  if (location.pathname !== lastPath) {
    lastPath = location.pathname;
    refreshBannerInjected = false;
    applyRules();
  }
}

const origPushState = history.pushState.bind(history);
history.pushState = function (...args) {
  origPushState(...args);
  handleNavigation();
};

const origReplaceState = history.replaceState.bind(history);
history.replaceState = function (...args) {
  origReplaceState(...args);
  handleNavigation();
};

window.addEventListener("popstate", handleNavigation);

// ─── Init ─────────────────────────────────────────────────────────────────────

function init() {
  applyRules();
  startObserver();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}