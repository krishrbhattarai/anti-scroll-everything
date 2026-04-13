// Anti-Scroll Everything — Background Service Worker

// Listen for install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.set({
    ytEnabled: true,
  });
  console.log("[Anti-Scroll] Extension installed.");
});
