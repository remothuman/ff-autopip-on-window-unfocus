# Auto PiP On Unfocus (Firefox)

This extension automatically tries to enter Picture-in-Picture for the active tab's video when Firefox loses focus.

## Build distributable `.xpi`

From `firefox-auto-pip/` run:

```bash
./build.sh
```

Output:

- `dist/auto-pip-on-unfocus-<version>.xpi`
- `dist/auto-pip-on-unfocus-<version>.xpi.sha256`

## Install (temporary, for testing)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**
3. Select `firefox-auto-pip/manifest.json`.

## How it works

- Background script watches Firefox window focus changes.
- When Firefox is no longer focused, it first asks the active tab to call `requestPictureInPicture()`.
- On Firefox, that API is often unavailable, so it falls back to forcing a tab switch (opening a helper tab) to trigger Firefox's native PiP-on-tab-switch behavior.
- When Firefox regains focus, helper tabs are cleaned up and the original tab is restored.

## Notes

- Firefox native PiP-on-tab-switch must be enabled:
  - `about:config` -> `media.videocontrols.picture-in-picture.enable-when-switching-tabs.enabled` = `true`
- Some sites or browser states can block PiP unless there was a recent user interaction with the page/video.
- Firefox privileged pages (for example, `about:` pages) do not allow content scripts.
- After loading/reloading the extension, reload the video page at least once so the content script is injected.
