const LOCAL_UNFOCUS_DEBOUNCE_MS = 40;
const MIN_ATTEMPT_GAP_MS = 300;

let localUnfocusTimer = null;
let lastPiPAttemptTs = 0;

function logAutoPiP(event, detail) {
  if (typeof detail === "undefined") {
    console.debug("[auto-pip]", event);
    return;
  }
  console.debug("[auto-pip]", event, detail);
}

function isVideoCandidate(video) {
  if (!video) {
    return false;
  }
  if (video.disablePictureInPicture) {
    return false;
  }
  if (video.readyState < 2) {
    return false;
  }
  if (video.ended) {
    return false;
  }
  return !video.paused || video.currentTime > 0;
}

function pickBestVideo() {
  const videos = Array.from(document.querySelectorAll("video"));
  const candidates = videos.filter(isVideoCandidate);

  if (candidates.length === 0) {
    return null;
  }

  // Prefer the largest active video element on the page.
  candidates.sort((a, b) => {
    const areaA = a.clientWidth * a.clientHeight;
    const areaB = b.clientWidth * b.clientHeight;
    return areaB - areaA;
  });

  return candidates[0];
}

async function requestAutoPiP(trigger) {
  logAutoPiP("request-start", { trigger });

  const video = pickBestVideo();
  if (!video) {
    logAutoPiP("skip", "no-video");
    return { ok: false, hasCandidate: false, reason: "no-video" };
  }

  if (document.pictureInPictureElement) {
    logAutoPiP("skip", "already-in-pip");
    return { ok: true, hasCandidate: true, reason: "already-in-pip" };
  }

  if (typeof video.requestPictureInPicture !== "function") {
    logAutoPiP("skip", "api-unsupported");
    return { ok: false, hasCandidate: true, reason: "api-unsupported" };
  }

  const now = Date.now();
  if (now - lastPiPAttemptTs < MIN_ATTEMPT_GAP_MS) {
    logAutoPiP("skip", "throttled");
    return { ok: false, hasCandidate: true, reason: "throttled" };
  }
  lastPiPAttemptTs = now;

  try {
    logAutoPiP("calling requestPictureInPicture");
    await video.requestPictureInPicture();
    logAutoPiP("success", "entered-pip");
    return { ok: true, hasCandidate: true, reason: "entered-pip" };
  } catch (err) {
    // Browsers/sites may block PiP without a trusted user gesture.
    logAutoPiP("requestPictureInPicture failed", err && err.name ? err.name : err);
    return {
      ok: false,
      hasCandidate: true,
      reason: err && err.name ? err.name : "request-failed"
    };
  }
}

function scheduleLocalUnfocusAttempt() {
  if (localUnfocusTimer) {
    clearTimeout(localUnfocusTimer);
  }

  localUnfocusTimer = setTimeout(() => {
    localUnfocusTimer = null;
    void requestAutoPiP("local-unfocus");
  }, LOCAL_UNFOCUS_DEBOUNCE_MS);
}

window.addEventListener("blur", () => {
  scheduleLocalUnfocusAttempt();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    scheduleLocalUnfocusAttempt();
  }
});

browser.runtime.onMessage.addListener((message) => {
  if (message && message.type === "AUTO_PIP_REQUEST") {
    return requestAutoPiP("background-message");
  }
  return undefined;
});

logAutoPiP("content-script-loaded", { url: location.href });
