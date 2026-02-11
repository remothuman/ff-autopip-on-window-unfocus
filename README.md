# autopip-ff

Firefox extension project for auto Picture-in-Picture behavior when Firefox loses focus.

## Build a distributable package

Run:

```bash
./firefox-auto-pip/build.sh
```

This creates:

- `firefox-auto-pip/dist/auto-pip-on-unfocus-<version>.xpi`
- `firefox-auto-pip/dist/auto-pip-on-unfocus-<version>.xpi.sha256`

The version is read from `firefox-auto-pip/manifest.json`.

## Project layout

- `firefox-auto-pip/`: extension source, packaging script, and extension README.
