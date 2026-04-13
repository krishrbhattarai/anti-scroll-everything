const CONFIG = {
  MAX_POSTS: 6,
  REFRESH_COOLDOWN_MS: 5 * 60 * 1000,
  STORAGE_KEY: "ig_last_refresh",
};

const isHome    = () => location.pathname === "/";
const isExplore = () => location.pathname.startsWith("/explore");
const isReels   = () => location.pathname.startsWith("/reels");

let bannerInjected = false;
let observer = null;
let lastPath = location.pathname;
let scrollLocked = false;
let bannerTop = null;

const getLastRefresh = ()   => parseInt(localStorage.getItem(CONFIG.STORAGE_KEY) || "0", 10);
const setLastRefresh = ()   => localStorage.setItem(CONFIG.STORAGE_KEY, Date.now().toString());
const getCooldown    = ()   => Math.max(0, CONFIG.REFRESH_COOLDOWN_MS - (Date.now() - getLastRefresh()));
const formatTime     = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

// SCROLL LOCK - prevent scrolling past the banner
function lockScrollAtBanner() {
  if (scrollLocked) return;
  const banner = document.getElementById("antiscroll-ig-banner");
  if (!banner) return;

  scrollLocked = true;

  window.addEventListener("scroll", () => {
    const b = document.getElementById("antiscroll-ig-banner");
    if (!b) return;
    // Get banner's top relative to the document
    const limit = b.getBoundingClientRect().top + window.scrollY - 20;
    if (window.scrollY > limit) {
      window.scrollTo({ top: limit, behavior: "instant" });
    }
  }, { passive: false });
}

// STORIES 
function normalizeHomeFeed() {
  if (!isHome()) return;

  document.querySelectorAll(
    '[aria-label="Stories tray"], [aria-label="Instagram Stories"]'
  ).forEach((el) => {
    if (el.tagName !== "MAIN" && el.tagName !== "BODY") el.style.display = "none";
  });

  const main = document.querySelector("main[role='main']");
  if (!main) return;
  const articles = main.querySelectorAll("article");
  if (articles.length === 0) return;

  const firstArticle = articles[0];
  Array.from(main.children).forEach((child) => {
    if (child.contains(firstArticle) || child === firstArticle) return;
    if (child.querySelectorAll("canvas").length >= 3) {
      child.style.display = "none";
      return;
    }
    child.querySelectorAll("ul, [role='list']").forEach((list) => {
      if (list.children.length < 3) return;
      let imgCount = 0;
      for (const item of list.children) {
        if (item.querySelector("img")) imgCount++;
      }
      if (imgCount / list.children.length > 0.8) child.style.display = "none";
    });
  });
} 

// NAV cleanup
function cleanNav() {
  const blocked = ["/reels/", "/reels", "/explore/", "/explore"];
  document.querySelectorAll("nav a, [role='navigation'] a").forEach((a) => {
    if (blocked.includes(a.getAttribute("href"))) {
      (a.closest("li") || a.closest("[role='listitem']") || a).style.display = "none";
    }
  });
  document.querySelectorAll('a[href*="/shop"], a[href*="threads.net"]').forEach((a) => {
    (a.closest("li") || a.closest("[role='listitem']") || a).style.display = "none";
  });
}

// FEED - cap to MAX_POSTS
function enforceFeedLimit() {
  if (!isHome()) return;
  const main = document.querySelector("main[role='main']");
  if (!main) return;

  const articles = main.querySelectorAll("article");
  let realPostCount = 0;
  let lastVisibleArticle = null;

  articles.forEach((article) => {
    const isSuggested =
      article.querySelector('[aria-label*="Suggested"]') ||
      article.querySelector('[aria-label*="suggested"]') ||
      article.closest('[aria-label*="Suggested"]');
    if (isSuggested) { article.style.display = "none"; return; }

    const hasVideo = article.querySelector("video[playsinline]");
    const reelLabel = article.querySelector('[aria-label*="Reel"], [aria-label*="reel"]');
    if (hasVideo && reelLabel) { article.style.display = "none"; return; }

    if (realPostCount < CONFIG.MAX_POSTS) {
      article.style.display = "";
      lastVisibleArticle = article;
      realPostCount++;
    } else {
      // Hide everything past the limit - including newly injected articles
      article.style.display = "none";
    }
  });

  if (realPostCount >= CONFIG.MAX_POSTS && lastVisibleArticle) {
    injectBanner(lastVisibleArticle);
  }
}

// Banner inserted directly after the 6th visible article. i do this manually since instagram's feed is very dynamic and can inject new posts pretty agressively.
function injectBanner(lastVisibleArticle) {
  const oldBanner = document.getElementById("antiscroll-ig-banner");
  if (oldBanner) oldBanner.remove();   //removing old banner if it exists to prevent duplicates when refreshing

  const banner = document.createElement("div");
  banner.id = "antiscroll-ig-banner";
  banner.innerHTML = `
    <div class="as-ig-inner">
      <div class="as-ig-rule"></div>
      <p class="as-ig-title">and....that's your 6!</p>
      <p class="as-ig-subtitle">no more scrolling.</p>
      <button id="antiscroll-ig-btn" class="as-ig-btn">
        <span class="as-ig-label">Refresh feed</span>
        <span class="as-ig-timer" style="display:none"></span>
      </button>
      <p class="as-ig-hint">Use the search bar to find someone specific</p>
    </div>
  `;

  lastVisibleArticle.insertAdjacentElement("afterend", banner);
  bannerInjected = true;

  setupBannerButton();
  lockScrollAtBanner();
}

function setupBannerButton() {
  const btn   = document.getElementById("antiscroll-ig-btn");
  const label = btn?.querySelector(".as-ig-label");
  const timer = btn?.querySelector(".as-ig-timer");
  if (!btn) return;

  function tick() {
    const rem = getCooldown();
    if (rem > 0) {
      btn.disabled = true;
      btn.classList.add("as-ig-btn--cooldown");
      label.style.display = "none";
      timer.style.display = "inline";
      timer.textContent = `Next refresh in ${formatTime(rem)}`;
    } else {
      btn.disabled = false;
      btn.classList.remove("as-ig-btn--cooldown");
      label.style.display = "inline";
      timer.style.display = "none";
    }
  }

  btn.addEventListener("click", () => {
    if (getCooldown() > 0) return;
    setLastRefresh();
    location.href = "/";
  });

  tick();
  setInterval(tick, 1000);
}

// RESTRICTED PAGES
function handleRestrictedPages() {
  if (isExplore() || isReels()) location.href = "/";
}

function applyRules() {
  handleRestrictedPages();
  cleanNav();
  normalizeHomeFeed();
  enforceFeedLimit();
}

function startObserver() {
  if (observer) observer.disconnect();
  let pending = false;
  observer = new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { applyRules(); pending = false; });
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function handleNavigation() {
  if (location.pathname !== lastPath) {
    lastPath = location.pathname;
    bannerInjected = false;
    scrollLocked = false;
    applyRules();
  }
}

const origPushState = history.pushState.bind(history);
history.pushState = function (...args) {
  origPushState(...args);
  handleNavigation();
};
window.addEventListener("popstate", handleNavigation);

function init() {
  applyRules();
  startObserver();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
