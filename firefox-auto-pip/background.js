const WINDOW_UNFOCUS_CHECK_DELAY_MS = 45;
const HELPER_TAB_PATH = "helper.html";

let lastFocusedWindowId = null;
let unfocusTimer = null;

// windowId -> { sourceTabId, helperTabId }
const helperTabsByWindowId = new Map();
const pipTabIds = new Set();

async function anyFirefoxWindowFocused() {
  try {
    const win = await browser.windows.getLastFocused();
    return !!(win && win.focused);
  } catch (_err) {
    return false;
  }
}

async function initializeLastFocusedWindow() {
  try {
    const win = await browser.windows.getLastFocused();
    if (win && typeof win.id === "number") {
      lastFocusedWindowId = win.id;
    }
  } catch (_err) {
    // Ignore.
  }
}

async function getTargetTab(windowId) {
  let tabs = [];
  try {
    if (typeof windowId === "number") {
      tabs = await browser.tabs.query({ windowId, active: true });
    } else {
      tabs = await browser.tabs.query({ active: true, lastFocusedWindow: true });
    }
  } catch (_err) {
    return null;
  }
  return tabs[0] || null;
}

async function requestPiPFromTab(tabId) {
  try {
    return await browser.tabs.sendMessage(tabId, { type: "AUTO_PIP_REQUEST" });
  } catch (_err) {
    return null;
  }
}

async function createHelperTabSwitch(targetTab) {
  if (!targetTab || typeof targetTab.windowId !== "number" || !targetTab.id) {
    return;
  }

  if (helperTabsByWindowId.has(targetTab.windowId)) {
    return;
  }

  let helperTab = null;
  try {
    const sourceTitle =
      typeof targetTab.title === "string" ? targetTab.title : "";
    const createDetails = {
      windowId: targetTab.windowId,
      url: `${browser.runtime.getURL(HELPER_TAB_PATH)}?title=${encodeURIComponent(
        sourceTitle
      )}`,
      active: true
    };
    if (typeof targetTab.index === "number") {
      createDetails.index = targetTab.index + 1;
    }
    helperTab = await browser.tabs.create(createDetails);
  } catch (_err) {
    return;
  }

  helperTabsByWindowId.set(targetTab.windowId, {
    sourceTabId: targetTab.id,
    helperTabId: helperTab.id
  });
}

async function cleanupHelperForWindow(windowId, restoreSource) {
  const state = helperTabsByWindowId.get(windowId);
  if (!state) {
    return;
  }

  helperTabsByWindowId.delete(windowId);

  if (restoreSource && typeof state.sourceTabId === "number") {
    try {
      await browser.tabs.update(state.sourceTabId, { active: true });
    } catch (_err) {
      // Source tab may no longer exist.
    }
  }

  if (typeof state.helperTabId === "number") {
    try {
      await browser.tabs.remove(state.helperTabId);
    } catch (_err) {
      // Helper tab may already be gone.
    }
  }
}

async function cleanupHelpersOnFocus(focusedWindowId) {
  const windowIds = Array.from(helperTabsByWindowId.keys());
  await Promise.all(
    windowIds.map((windowId) =>
      cleanupHelperForWindow(windowId, windowId === focusedWindowId)
    )
  );
}

async function triggerPiPForWindow(windowId) {
  if (pipTabIds.size > 0) {
    return;
  }

  const activeTab = await getTargetTab(windowId);
  if (!activeTab || !activeTab.id) {
    return;
  }

  const result = await requestPiPFromTab(activeTab.id);
  if (result && result.ok) {
    return;
  }

  // Firefox-specific fallback:
  // Simulate a tab switch so Firefox native "PiP on tab switch" can trigger.
  const hasCandidateVideo = !!(result && result.hasCandidate);
  const isYouTubeTab =
    typeof activeTab.url === "string" &&
    /^https?:\/\/(?:www\.)?youtube\.com\//.test(activeTab.url);
  if (hasCandidateVideo || activeTab.audible || isYouTubeTab) {
    await createHelperTabSwitch(activeTab);
  }
}

browser.runtime.onMessage.addListener((message, sender) => {
  if (!message || typeof message.type !== "string") {
    return undefined;
  }

  if (message.type === "AUTO_PIP_HAS_ACTIVE_SESSION") {
    return Promise.resolve(pipTabIds.size > 0);
  }

  if (message.type === "AUTO_PIP_IS_ACTIVE_TAB") {
    if (!sender || !sender.tab || typeof sender.tab.id !== "number") {
      return Promise.resolve(false);
    }

    return browser.tabs
      .get(sender.tab.id)
      .then((tab) => !!(tab && tab.active))
      .catch(() => false);
  }

  if (message.type === "AUTO_PIP_PIP_STATE") {
    if (!sender || !sender.tab || typeof sender.tab.id !== "number") {
      return undefined;
    }

    if (message.active) {
      pipTabIds.add(sender.tab.id);
    } else {
      pipTabIds.delete(sender.tab.id);
    }
    return undefined;
  }

  return undefined;
});

browser.tabs.onRemoved.addListener((tabId) => {
  pipTabIds.delete(tabId);

      for (const [windowId, state] of helperTabsByWindowId.entries()) {
    if (state.helperTabId === tabId || state.sourceTabId === tabId) {
      helperTabsByWindowId.delete(windowId);
    }
  }
});

browser.windows.onRemoved.addListener((windowId) => {
  helperTabsByWindowId.delete(windowId);
  if (lastFocusedWindowId === windowId) {
    lastFocusedWindowId = null;
  }
});

initializeLastFocusedWindow();

browser.windows.onFocusChanged.addListener((windowId) => {
  if (windowId !== browser.windows.WINDOW_ID_NONE) {
    lastFocusedWindowId = windowId;
    if (unfocusTimer) {
      clearTimeout(unfocusTimer);
      unfocusTimer = null;
    }
    void cleanupHelpersOnFocus(windowId);
    return;
  }

  if (unfocusTimer) {
    clearTimeout(unfocusTimer);
  }

  // Delay + recheck avoids false triggers while switching between Firefox windows.
  unfocusTimer = setTimeout(async () => {
    unfocusTimer = null;
    const focused = await anyFirefoxWindowFocused();
    if (focused) {
      return;
    }
    await triggerPiPForWindow(lastFocusedWindowId);
  }, WINDOW_UNFOCUS_CHECK_DELAY_MS);
});
