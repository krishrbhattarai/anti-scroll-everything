// Anti-Scroll Everything — Popup Script

const ytToggle  = document.getElementById("yt-toggle");
const ytStatus  = document.getElementById("yt-status");
const igToggle  = document.getElementById("ig-toggle");
const igStatus  = document.getElementById("ig-status");

// Load saved state
chrome.storage.sync.get(["ytEnabled", "igEnabled"], (result) => {
  const yt = result.ytEnabled !== false;
  const ig = result.igEnabled !== false;
  ytToggle.checked = yt;
  igToggle.checked = ig;
  updateYtStatus(yt);
  updateIgStatus(ig);
});

ytToggle.addEventListener("change", () => {
  const enabled = ytToggle.checked;
  chrome.storage.sync.set({ ytEnabled: enabled });
  updateYtStatus(enabled);
  reloadActiveTab("youtube.com");
});

igToggle.addEventListener("change", () => {
  const enabled = igToggle.checked;
  chrome.storage.sync.set({ igEnabled: enabled });
  updateIgStatus(enabled);
  reloadActiveTab("instagram.com");
});

function reloadActiveTab(domain) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]?.url?.includes(domain)) {
      chrome.tabs.reload(tabs[0].id);
    }
  });
}

function updateYtStatus(enabled) {
  ytStatus.textContent = enabled ? "6 videos · No Shorts · Active" : "Disabled";
  ytStatus.className = `platform-status${enabled ? " active" : ""}`;
}

function updateIgStatus(enabled) {
  igStatus.textContent = enabled ? "6 posts · No Reels · No Stories · Active" : "Disabled";
  igStatus.className = `platform-status${enabled ? " active" : ""}`;
}
