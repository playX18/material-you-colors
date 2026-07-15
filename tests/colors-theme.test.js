const assert = require("node:assert/strict");
const test = require("node:test");

const {
  contrastRatio,
  ensureContrast,
  oklabToRgb,
  rgbToOklab,
  toHex,
} = require("../out/colors");
const { buildTheme } = require("../out/theme");

const darkScheme = {
  background: "#101010",
  onBackground: "#eeeeee",
  surface: "#101010",
  onSurface: "#eeeeee",
  onSurfaceVariant: "#b8b8b8",
  outline: "#888888",
  outlineVariant: "#444444",
  surfaceContainer: "#181818",
  surfaceContainerLow: "#141414",
  surfaceContainerHigh: "#202020",
  surfaceContainerHighest: "#282828",
  primary: "#a9c7ff",
  onPrimary: "#102f57",
  primaryContainer: "#29486f",
  secondary: "#bdc7dc",
  tertiary: "#dbbce0",
  error: "#ffb4ab",
  onError: "#690005",
  errorContainer: "#93000a",
  onErrorContainer: "#ffdad6",
};

const lightScheme = {
  ...darkScheme,
  background: "#fffafa",
  onBackground: "#202020",
  surface: "#fffafa",
  onSurface: "#202020",
  onSurfaceVariant: "#505050",
  outline: "#707070",
  outlineVariant: "#c5c5c5",
  surfaceContainer: "#f0eeee",
  surfaceContainerLow: "#f8f5f5",
  surfaceContainerHigh: "#e9e5e5",
  surfaceContainerHighest: "#e2dddd",
  primary: "#315f91",
  onPrimary: "#ffffff",
  primaryContainer: "#d1e4ff",
  secondary: "#555f71",
  tertiary: "#6e5675",
  error: "#ba1a1a",
  onError: "#ffffff",
  errorContainer: "#ffdad6",
  onErrorContainer: "#410002",
};

const pywal = {
  special: {
    background: "#101010",
    foreground: "#eeeeee",
    cursor: "#eeeeee",
  },
  colors: Object.fromEntries(
    Array.from({ length: 16 }, (_, index) => [
      `color${index}`,
      index === 0 ? "#101010" : `#${(0x202020 + index * 0x030303)
        .toString(16)
        .padStart(6, "0")}`,
    ])
  ),
};

test("Oklab conversion round-trips sRGB primaries", () => {
  for (const rgb of [
    { r: 255, g: 0, b: 0 },
    { r: 0, g: 255, b: 0 },
    { r: 0, g: 0, b: 255 },
    { r: 123, g: 45, b: 210 },
  ]) {
    assert.equal(toHex(oklabToRgb(rgbToOklab(rgb))), toHex(rgb));
  }
});

test("contrast adjustment reaches WCAG AA", () => {
  const adjusted = ensureContrast("#333333", "#101010", 4.5, "#eeeeee");
  assert.ok(contrastRatio(adjusted, "#101010") >= 4.5);
});

test("light and dark syntax colors have 4.5:1 contrast", () => {
  for (const [scheme, dark] of [
    [darkScheme, true],
    [lightScheme, false],
  ]) {
    const theme = buildTheme(scheme, pywal, dark);
    const background = theme.workbench["editor.background"];

    for (const value of Object.values(theme.tokens)) {
      const foreground = typeof value === "string" ? value : value.foreground;
      assert.ok(contrastRatio(foreground, background) >= 4.5, foreground);
    }
    for (const value of Object.values(theme.semanticTokens.rules)) {
      const foreground = typeof value === "string" ? value : value.foreground;
      assert.ok(contrastRatio(foreground, background) >= 4.5, foreground);
    }
  }
});
