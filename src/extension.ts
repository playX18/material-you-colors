import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import {
  defaultColorsPath,
  exportFilePath,
  readMaterialYouExport,
} from "./material-you";
import {
  defaultModePaths,
  detectMode,
  FollowSource,
  ModeSource,
  ThemeVariant,
} from "./mode";
import { updateGlobalSetting, updateGlobalValue } from "./settings";
import { buildTheme, Theme } from "./theme";

const EXTENSION_ID = "materialYouColors";
const CONFIG_SECTION = "materialYouColors";
const COLORS_PATH_KEY = "colorsPath";
const FOLLOW_SOURCE_KEY = "followSource";
const VARIANT_KEY = "variant";

const THEME_DARK = "Material You Dark";
const THEME_LIGHT = "Material You Light";
const WATCH_DEBOUNCE_MS = 300;
const EXPORT_READ_RETRIES = 3;

type ActiveModeSource = ModeSource | "manual";

let statusBarItem: vscode.StatusBarItem | undefined;
let outputChannel: vscode.OutputChannel | undefined;
let watchers: fs.FSWatcher[] = [];
let debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();
let restartTimers = new Set<ReturnType<typeof setTimeout>>();
let watcherGeneration = 0;
let applying = false;
let applyPending = false;
let activeSource: ActiveModeSource = "manual";

function log(message: string): void {
  outputChannel?.appendLine(`[material-you-colors] ${message}`);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getConfig(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration(CONFIG_SECTION);
}

function getColorsPathSetting(): string {
  return getConfig().get<string>(COLORS_PATH_KEY) ?? "";
}

function getFollowSourceSetting(): FollowSource {
  const value = getConfig().get<string>(FOLLOW_SOURCE_KEY);
  if (value === "koi" || value === "kde" || value === "export") {
    return value;
  }
  return "auto";
}

function getVariantSetting(): "dark" | "light" | "follow" {
  const value = getConfig().get<string>(VARIANT_KEY);
  if (value === "light" || value === "follow") {
    return value;
  }
  return "dark";
}

function resolveMode(exportMode?: { light?: boolean }): {
  source: ActiveModeSource;
  variant: ThemeVariant;
} {
  const setting = getVariantSetting();
  if (setting !== "follow") {
    return { source: "manual", variant: setting };
  }
  const kind = vscode.window.activeColorTheme.kind;
  const fallback =
    kind === vscode.ColorThemeKind.Light ||
    kind === vscode.ColorThemeKind.HighContrastLight
      ? "light"
      : "dark";
  return detectMode(
    getFollowSourceSetting(),
    defaultModePaths(),
    fallback,
    exportMode
  );
}

function themeLabel(variant: ThemeVariant): string {
  return variant === "dark" ? THEME_DARK : THEME_LIGHT;
}

async function writeThemes(themes: {
  dark: Theme;
  light: Theme;
}): Promise<void> {
  await updateGlobalSetting<Record<string, unknown>>(
    "workbench",
    "colorCustomizations",
    (current) => ({
      ...current,
      [`[${THEME_DARK}]`]: themes.dark.workbench,
      [`[${THEME_LIGHT}]`]: themes.light.workbench,
    })
  );

  await updateGlobalSetting<Record<string, unknown>>(
    "editor",
    "tokenColorCustomizations",
    (current) => ({
      ...current,
      [`[${THEME_DARK}]`]: themes.dark.tokens,
      [`[${THEME_LIGHT}]`]: themes.light.tokens,
    })
  );

  await updateGlobalSetting<Record<string, unknown>>(
    "editor",
    "semanticTokenColorCustomizations",
    (current) => ({
      ...current,
      [`[${THEME_DARK}]`]: themes.dark.semanticTokens,
      [`[${THEME_LIGHT}]`]: themes.light.semanticTokens,
    })
  );
}

async function setActiveTheme(variant: ThemeVariant): Promise<void> {
  await updateGlobalValue("workbench", "colorTheme", themeLabel(variant));
}

async function readExportWithRetries(colorsPath: string) {
  let lastError: unknown;
  for (let attempt = 0; attempt <= EXPORT_READ_RETRIES; attempt++) {
    try {
      return readMaterialYouExport(colorsPath);
    } catch (err) {
      lastError = err;
      if (attempt < EXPORT_READ_RETRIES) {
        await delay(100 * (attempt + 1));
      }
    }
  }
  throw lastError;
}

async function readExportMode(): Promise<{ light?: boolean } | undefined> {
  try {
    const data = await readExportWithRetries(getColorsPathSetting());
    return { light: data.light };
  } catch (err) {
    log(
      `Unable to read export mode: ${err instanceof Error ? err.message : String(err)}`
    );
    return undefined;
  }
}

export async function applyTheme(
  context: vscode.ExtensionContext,
  silent = false
): Promise<void> {
  if (applying) {
    applyPending = true;
    log("applyTheme already in progress, scheduling another apply");
    return;
  }
  applying = true;
  try {
    const colorsPath = getColorsPathSetting();
    const file = exportFilePath(colorsPath);
    const data = await readExportWithRetries(colorsPath);
    const mode = resolveMode(data);

    const darkTheme = buildTheme(data.schemes.dark, data.pywal.dark, true);
    const lightTheme = buildTheme(data.schemes.light, data.pywal.light, false);

    log(
      `Applying ${mode.variant} theme from ${file} (source=${mode.source}, surface=${data.schemes[mode.variant].surface})`
    );

    await writeThemes({ dark: darkTheme, light: lightTheme });
    await setActiveTheme(mode.variant);
    await context.globalState.update(`${EXTENSION_ID}.variant`, mode.variant);
    activeSource = mode.source;
    updateStatusBar(mode.variant, mode.source);

    if (!silent) {
      vscode.window.setStatusBarMessage(
        `Material You theme applied (${mode.variant}, ${mode.source})`,
        3000
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`Error: ${message}`);
    if (!silent) {
      vscode.window.showErrorMessage(`Material You Colors: ${message}`);
    }
  } finally {
    applying = false;
    if (applyPending) {
      applyPending = false;
      void applyTheme(context, true);
    }
  }
}

async function switchToCurrentMode(
  context: vscode.ExtensionContext,
  followOnly: boolean,
  exportMode?: { light?: boolean }
): Promise<void> {
  if (followOnly && getVariantSetting() !== "follow") {
    return;
  }
  const mode = resolveMode(exportMode);
  await setActiveTheme(mode.variant);
  await context.globalState.update(`${EXTENSION_ID}.variant`, mode.variant);
  activeSource = mode.source;
  log(`Switched to ${mode.variant} theme (source=${mode.source})`);
  updateStatusBar(mode.variant, mode.source);
}

async function setVariant(
  context: vscode.ExtensionContext,
  variant: ThemeVariant
): Promise<void> {
  await updateGlobalValue(CONFIG_SECTION, VARIANT_KEY, variant);
  await switchToCurrentMode(context, false);
}

async function toggleVariant(context: vscode.ExtensionContext): Promise<void> {
  const mode = resolveMode(await readExportMode());
  await setVariant(context, mode.variant === "dark" ? "light" : "dark");
}

function updateStatusBar(variant: ThemeVariant, source = activeSource): void {
  if (!statusBarItem) {
    return;
  }
  const follow = getVariantSetting() === "follow" ? "follow" : "manual";
  statusBarItem.text = `$(symbol-color) Material You: ${variant} (${follow}: ${source})`;
  statusBarItem.tooltip = "Click to toggle light/dark variant";
}

function queueWatchEvent(
  context: vscode.ExtensionContext,
  name: "export" | "mode"
): void {
  const existing = debounceTimers.get(name);
  if (existing) {
    clearTimeout(existing);
  }
  debounceTimers.set(
    name,
    setTimeout(() => {
      debounceTimers.delete(name);
      if (name === "export") {
        void applyTheme(context, true);
      } else {
        void readExportMode().then((exportMode) =>
          switchToCurrentMode(context, true, exportMode)
        );
      }
    }, WATCH_DEBOUNCE_MS)
  );
}

function stopWatchers(): void {
  watcherGeneration++;
  for (const watcher of watchers) {
    watcher.close();
  }
  watchers = [];
  for (const timer of debounceTimers.values()) {
    clearTimeout(timer);
  }
  debounceTimers.clear();
  for (const timer of restartTimers) {
    clearTimeout(timer);
  }
  restartTimers.clear();
}

function startWatchers(context: vscode.ExtensionContext): void {
  stopWatchers();
  const generation = watcherGeneration;
  const modePaths = defaultModePaths();
  const targets: Array<{ file: string; name: "export" | "mode" }> = [
    { file: exportFilePath(getColorsPathSetting()), name: "export" },
    { file: modePaths.koi, name: "mode" },
    { file: modePaths.kde, name: "mode" },
  ];

  for (const target of targets) {
    const directory = path.dirname(target.file);
    const filename = path.basename(target.file);
    log(`Watching ${target.file} for ${target.name} changes`);
    try {
      const watcher = fs.watch(directory, (eventType, changedName) => {
        if (changedName && changedName.toString() !== filename) {
          return;
        }
        log(`File event: ${eventType} on ${target.file}`);
        queueWatchEvent(context, target.name);
      });
      watcher.on("error", (err) => {
        log(
          `Watcher error for ${target.file}: ${err instanceof Error ? err.message : String(err)}`
        );
        if (generation !== watcherGeneration) {
          return;
        }
        const restart = setTimeout(() => {
          restartTimers.delete(restart);
          if (generation === watcherGeneration) {
            startWatchers(context);
          }
        }, 1000);
        restartTimers.add(restart);
      });
      watchers.push(watcher);
    } catch (err) {
      log(
        `Failed to watch ${target.file}: ${err instanceof Error ? err.message : String(err)}`
      );
      const restart = setTimeout(() => {
        restartTimers.delete(restart);
        if (generation === watcherGeneration) {
          startWatchers(context);
        }
      }, 2000);
      restartTimers.add(restart);
    }
  }
}

export function activate(context: vscode.ExtensionContext): void {
  outputChannel = vscode.window.createOutputChannel("Material You Colors");
  context.subscriptions.push(outputChannel);

  statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Right,
    100
  );
  statusBarItem.command = `${EXTENSION_ID}.toggleVariant`;
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  context.subscriptions.push(
    vscode.commands.registerCommand(`${EXTENSION_ID}.reload`, () =>
      applyTheme(context)
    ),
    vscode.commands.registerCommand(`${EXTENSION_ID}.setDark`, () =>
      setVariant(context, "dark")
    ),
    vscode.commands.registerCommand(`${EXTENSION_ID}.setLight`, () =>
      setVariant(context, "light")
    ),
    vscode.commands.registerCommand(`${EXTENSION_ID}.toggleVariant`, () =>
      toggleVariant(context)
    ),
    vscode.window.onDidChangeActiveColorTheme(() => {
      void readExportMode().then((exportMode) =>
        switchToCurrentMode(context, true, exportMode)
      );
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration(`${CONFIG_SECTION}.${COLORS_PATH_KEY}`)) {
        startWatchers(context);
        void applyTheme(context, true);
        return;
      }
      if (
        event.affectsConfiguration(`${CONFIG_SECTION}.${VARIANT_KEY}`) ||
        event.affectsConfiguration(`${CONFIG_SECTION}.${FOLLOW_SOURCE_KEY}`)
      ) {
        void readExportMode().then((exportMode) =>
          switchToCurrentMode(context, false, exportMode)
        );
      }
    })
  );

  log(`Activating material-you-colors (source: ${defaultColorsPath()})`);
  void applyTheme(context, true);
  startWatchers(context);
}

export function deactivate(): void {
  stopWatchers();
}
