import * as fs from "fs";
import * as os from "os";
import * as path from "path";

export type FollowSource = "auto" | "koi" | "kde" | "export";
export type ModeSource = "koi" | "kde" | "export" | "vscode";
export type ThemeVariant = "dark" | "light";

export interface DetectedMode {
  source: ModeSource;
  variant: ThemeVariant;
}

export interface ModePaths {
  koi: string;
  kde: string;
}

export interface ExportMode {
  light?: boolean;
}

function configHome(): string {
  const configured = process.env.XDG_CONFIG_HOME;
  if (configured && path.isAbsolute(configured)) {
    return configured;
  }
  return path.join(os.homedir(), ".config");
}

export function defaultModePaths(): ModePaths {
  const home = configHome();
  return {
    koi: path.join(home, "koirc"),
    kde: path.join(home, "kdeglobals"),
  };
}

function iniValue(
  contents: string,
  section: string,
  key: string
): string | undefined {
  let currentSection: string | undefined;
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith(";")) {
      continue;
    }
    const header = trimmed.match(/^\[([^\]]+)]$/);
    if (header) {
      currentSection = header[1];
      continue;
    }
    if (currentSection !== section) {
      continue;
    }
    const separator = trimmed.indexOf("=");
    if (separator === -1 || trimmed.slice(0, separator).trim() !== key) {
      continue;
    }
    return trimmed.slice(separator + 1).trim();
  }
  return undefined;
}

function variantFromName(value: string | undefined): ThemeVariant | undefined {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }
  if (normalized.includes("light")) {
    return "light";
  }
  if (normalized.includes("dark")) {
    return "dark";
  }
  return undefined;
}

function parseColor(
  value: string | undefined
): [number, number, number] | undefined {
  if (!value) {
    return undefined;
  }
  const hex = value.trim().match(/^#?([0-9a-f]{6})$/i);
  if (hex) {
    return [
      parseInt(hex[1].slice(0, 2), 16),
      parseInt(hex[1].slice(2, 4), 16),
      parseInt(hex[1].slice(4, 6), 16),
    ];
  }
  const channels = value.split(",").map((channel) => Number(channel.trim()));
  if (
    channels.length === 3 &&
    channels.every(
      (channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255
    )
  ) {
    return [channels[0], channels[1], channels[2]];
  }
  return undefined;
}

function luminance(color: [number, number, number]): number {
  const [red, green, blue] = color.map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function readKoiMode(file: string): ThemeVariant | undefined {
  try {
    return variantFromName(
      iniValue(fs.readFileSync(file, "utf8"), "General", "current")
    );
  } catch {
    return undefined;
  }
}

export function readKdeMode(file: string): ThemeVariant | undefined {
  try {
    const contents = fs.readFileSync(file, "utf8");
    const colorScheme = iniValue(contents, "General", "ColorScheme");
    const scheme = /^materialyou(?:light|dark)2?$/i.test(colorScheme ?? "")
      ? variantFromName(colorScheme)
      : undefined;
    if (scheme) {
      return scheme;
    }
    const foreground = parseColor(
      iniValue(contents, "Colors:Window", "ForegroundNormal")
    );
    const background = parseColor(
      iniValue(contents, "Colors:Window", "BackgroundNormal")
    );
    if (foreground && background) {
      return luminance(background) >= luminance(foreground) ? "light" : "dark";
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function detectMode(
  followSource: FollowSource,
  paths: ModePaths,
  fallbackVariant: ThemeVariant,
  exportMode?: ExportMode
): DetectedMode {
  const fallback: DetectedMode = {
    source: "vscode",
    variant: fallbackVariant,
  };
  const fromExport: DetectedMode | undefined =
    exportMode?.light === undefined
      ? undefined
      : {
          source: "export",
          variant: exportMode.light ? "light" : "dark",
        };

  if (followSource === "export") {
    return fromExport ?? fallback;
  }

  if (followSource === "koi" || followSource === "auto") {
    const variant = readKoiMode(paths.koi);
    if (variant) {
      return { source: "koi", variant };
    }
  }

  if (followSource === "kde" || followSource === "auto") {
    const variant = readKdeMode(paths.kde);
    if (variant) {
      return { source: "kde", variant };
    }
  }

  return fromExport ?? fallback;
}
