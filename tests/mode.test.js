const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { detectMode, readKdeMode, readKoiMode } = require("../out/mode");

function fixtureFiles(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "material-you-mode-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return {
    koi: path.join(directory, "koirc"),
    kde: path.join(directory, "kdeglobals"),
  };
}

test("reads Koi's persisted current mode", (t) => {
  const files = fixtureFiles(t);
  fs.writeFileSync(files.koi, "[General]\ncurrent=Light\n");
  assert.equal(readKoiMode(files.koi), "light");
});

test("reads Material You KDE scheme names and palette polarity", (t) => {
  const files = fixtureFiles(t);
  fs.writeFileSync(files.kde, "[General]\nColorScheme=MaterialYouDark2\n");
  assert.equal(readKdeMode(files.kde), "dark");

  fs.writeFileSync(
    files.kde,
    "[Colors:Window]\nBackgroundNormal=#fafafa\nForegroundNormal=#202020\n"
  );
  assert.equal(readKdeMode(files.kde), "light");
});

test("auto mode prefers Koi, then KDE, export, and fallback", (t) => {
  const files = fixtureFiles(t);
  fs.writeFileSync(files.koi, "[General]\ncurrent=Dark\n");
  fs.writeFileSync(files.kde, "[General]\nColorScheme=MaterialYouLight\n");
  assert.deepEqual(detectMode("auto", files, "light", { light: true }), {
    source: "koi",
    variant: "dark",
  });

  fs.rmSync(files.koi);
  assert.deepEqual(detectMode("auto", files, "dark", { light: false }), {
    source: "kde",
    variant: "light",
  });

  fs.rmSync(files.kde);
  assert.deepEqual(detectMode("auto", files, "dark", { light: true }), {
    source: "export",
    variant: "light",
  });
  assert.deepEqual(detectMode("auto", files, "dark"), {
    source: "vscode",
    variant: "dark",
  });
});

test("explicit sources fall back to export", (t) => {
  const files = fixtureFiles(t);
  fs.writeFileSync(files.koi, "[General]\ncurrent=Light\n");
  assert.deepEqual(detectMode("kde", files, "dark", { light: false }), {
    source: "export",
    variant: "dark",
  });
});
