const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { readMaterialYouExport } = require("../out/material-you");

function exportFixture() {
  const scheme = {
    background: "#FFFFFF",
    onBackground: "#111111",
    surface: "#FFFFFF",
    onSurface: "#111111",
    outline: "#777777",
    primary: "#336699",
    onPrimary: "#FFFFFF",
    primaryContainer: "#CCDDEE",
  };
  const terminal = () => ({
    special: {
      background: "#FFFFFF",
      foreground: "#111111",
      cursor: "#336699",
    },
    colors: Object.fromEntries(
      Array.from({ length: 16 }, (_, index) => [`color${index}`, "#123456"])
    ),
  });
  return {
    schemes: { light: scheme, dark: scheme },
    pywal: { light: terminal(), dark: terminal() },
    light: true,
  };
}

test("validates and normalizes exported colors", (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "material-you-export-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const file = path.join(directory, "colors.json");
  fs.writeFileSync(file, JSON.stringify(exportFixture()));

  const parsed = readMaterialYouExport(file);
  assert.equal(parsed.schemes.light.background, "#ffffff");
  assert.equal(parsed.pywal.dark.colors.color15, "#123456");
});

test("rejects incomplete ANSI palettes with a field-specific error", (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "material-you-export-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const file = path.join(directory, "colors.json");
  const fixture = exportFixture();
  delete fixture.pywal.dark.colors.color15;
  fs.writeFileSync(file, JSON.stringify(fixture));

  assert.throws(
    () => readMaterialYouExport(file),
    /pywal\.dark\.colors\.color15 is required/
  );
});
