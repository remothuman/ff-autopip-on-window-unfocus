async function applyBrowserThemeColors() {
  if (
    typeof browser === "undefined" ||
    !browser.theme ||
    typeof browser.theme.getCurrent !== "function"
  ) {
    return;
  }

  try {
    const theme = await browser.theme.getCurrent();
    const colors = theme && theme.colors ? theme.colors : null;
    if (!colors) {
      return;
    }

    const backgroundColor = colors.toolbar || colors.frame;
    const textColor = colors.toolbar_text || colors.tab_background_text;
    const root = document.documentElement;
    const body = document.body;

    if (backgroundColor) {
      root.style.backgroundColor = backgroundColor;
      if (body) {
        body.style.backgroundColor = backgroundColor;
      }
    }
    if (textColor) {
      root.style.color = textColor;
      if (body) {
        body.style.color = textColor;
      }
    }
  } catch (_err) {
    // Ignore; CSS fallback still follows light/dark preference.
  }
}

void applyBrowserThemeColors();
