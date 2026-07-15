# Material You Colors

Material You Colors keeps VS Code and Cursor in sync with
[kde-material-you-colors](https://github.com/luisbocanegra/kde-material-you-colors).
It generates light and dark editor themes from the exported Material color
schemes and pywal palette.

## Features

- Reloads colors when the kde-material-you-colors export changes.
- Follows Koi, the active KDE color scheme, or the export's light/dark mode.
- Applies Material roles to the workbench and pywal colors to syntax and the
  integrated terminal.
- Adjusts syntax colors to a minimum 4.5:1 contrast ratio.
- Limits generated settings to the Material You Light and Material You Dark
  themes.

## Requirements

Install and run
[kde-material-you-colors](https://github.com/luisbocanegra/kde-material-you-colors).
Its widget or `kde-material-you-colors -a` process must be running so the
extension can read its JSON export.

The default export path is:

```text
/tmp/kde-material-you-colors-<username>.json
```

## Install

Install a packaged release with VS Code:

```bash
code --install-extension material-you-colors-0.1.0.vsix
```

For Cursor:

```bash
cursor --install-extension material-you-colors-0.1.0.vsix
```

Restart the editor after the first installation. The extension activates after
startup and selects the appropriate Material You theme.

## Usage

Open the command palette to run:

| Command | Action |
| --- | --- |
| `Material You Colors: Reload` | Reload the exported palette. |
| `Material You Colors: Use Dark Variant` | Select the dark theme and stop following external mode changes. |
| `Material You Colors: Use Light Variant` | Select the light theme and stop following external mode changes. |
| `Material You Colors: Toggle Light/Dark Variant` | Toggle the current variant. |

The status bar shows the active variant and its source. Clicking it toggles the
variant.

### Settings

| Setting | Default | Description |
| --- | --- | --- |
| `materialYouColors.colorsPath` | empty | Override the kde-material-you-colors export path. |
| `materialYouColors.variant` | `follow` | Use `dark`, `light`, or follow an external source. |
| `materialYouColors.followSource` | `auto` | Use `koi`, `kde`, `export`, or automatic fallback. |

In `auto` mode the extension checks Koi first, then KDE's applied palette, then
the export. Select `kde` if KDE should remain authoritative when Koi's saved
state is stale.

## Development

Development requires Node.js 20 or newer.

Install dependencies and run the test suite:

```bash
npm ci
npm test
```

Compile once:

```bash
npm run compile
```

Compile continuously while developing:

```bash
npm run watch
```

Press `F5` from VS Code or Cursor to launch an Extension Development Host.

## Build a VSIX

```bash
npm ci
npm test
npm run package
```

The package command compiles from a clean `out/` directory before creating
`material-you-colors-0.1.0.vsix`.

## License

[MIT](LICENSE)
