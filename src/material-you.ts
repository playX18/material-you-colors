import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { parseHex, toHex } from "./colors";

/** Material You dynamic color roles (light or dark scheme). */
export type MaterialYouScheme = Record<string, string>;

export interface PywalScheme {
  special: {
    background: string;
    foreground: string;
    cursor: string;
    backgroundIntense?: string;
    backgroundFaint?: string;
    foregroundIntense?: string;
    foregroundFaint?: string;
  };
  colors: Record<string, string>;
}

export interface MaterialYouExport {
  schemes: {
    light: MaterialYouScheme;
    dark: MaterialYouScheme;
  };
  pywal: {
    light: PywalScheme;
    dark: PywalScheme;
  };
  /** Current KDE Material You Colors light/dark mode when exported. */
  light?: boolean;
  best?: string[];
  wallpaper?: {
    type?: string;
    data?: string;
  };
}

function expandHome(inputPath: string): string {
  if (inputPath.startsWith("~" + path.sep) || inputPath === "~") {
    return path.join(os.homedir(), inputPath.slice(1));
  }
  return inputPath;
}

export function defaultColorsPath(): string {
  return path.join(
    os.tmpdir(),
    `kde-material-you-colors-${os.userInfo().username}.json`
  );
}

export function resolveColorsPath(configPath: string | undefined): string {
  const raw = configPath?.trim();
  if (!raw) {
    return defaultColorsPath();
  }
  return path.resolve(expandHome(raw));
}

function normalizeHex(hex: unknown, name: string): string {
  if (typeof hex !== "string") {
    throw new Error(`${name} must be a #RRGGBB color.`);
  }

  try {
    return toHex(parseHex(hex));
  } catch {
    throw new Error(`${name} must be a #RRGGBB color.`);
  }
}

function normalizePywalScheme(scheme: unknown, variant: string): PywalScheme {
  if (!scheme || typeof scheme !== "object") {
    throw new Error(`pywal.${variant} must be an object.`);
  }

  const raw = scheme as Record<string, unknown>;
  if (!raw.special || typeof raw.special !== "object") {
    throw new Error(`pywal.${variant}.special must be an object.`);
  }
  if (!raw.colors || typeof raw.colors !== "object") {
    throw new Error(`pywal.${variant}.colors must be an object.`);
  }

  const special = raw.special as Record<string, unknown>;
  const colors = raw.colors as Record<string, unknown>;
  const normalizedSpecial: PywalScheme["special"] = {
    background: normalizeHex(
      special.background,
      `pywal.${variant}.special.background`
    ),
    foreground: normalizeHex(
      special.foreground,
      `pywal.${variant}.special.foreground`
    ),
    cursor: normalizeHex(special.cursor, `pywal.${variant}.special.cursor`),
  };
  for (const key of [
    "backgroundIntense",
    "backgroundFaint",
    "foregroundIntense",
    "foregroundFaint",
  ] as const) {
    if (special[key] !== undefined) {
      normalizedSpecial[key] = normalizeHex(
        special[key],
        `pywal.${variant}.special.${key}`
      );
    }
  }

  const normalizedColors: Record<string, string> = {};
  for (const [key, value] of Object.entries(colors)) {
    normalizedColors[key] = normalizeHex(
      value,
      `pywal.${variant}.colors.${key}`
    );
  }
  return { special: normalizedSpecial, colors: normalizedColors };
}

function normalizeMaterialScheme(
  scheme: unknown,
  variant: string
): MaterialYouScheme {
  if (!scheme || typeof scheme !== "object") {
    throw new Error(`schemes.${variant} must be an object.`);
  }

  const out: MaterialYouScheme = {};
  for (const [key, value] of Object.entries(scheme)) {
    out[key] = normalizeHex(value, `schemes.${variant}.${key}`);
  }
  for (const key of [
    "background",
    "onBackground",
    "surface",
    "onSurface",
    "outline",
    "primary",
    "onPrimary",
    "primaryContainer",
  ]) {
    if (!out[key]) {
      throw new Error(`schemes.${variant}.${key} is required.`);
    }
  }
  return out;
}

export function readMaterialYouExport(colorsPath: string): MaterialYouExport {
  const file = resolveColorsPath(colorsPath);
  const raw = fs.readFileSync(file, "utf8");
  const parsed = JSON.parse(raw) as MaterialYouExport;

  if (!parsed.schemes?.light || !parsed.schemes?.dark) {
    throw new Error(
      `${file} is missing Material You schemes. Is kde-material-you-colors running?`
    );
  }
  if (!parsed.pywal?.light || !parsed.pywal?.dark) {
    throw new Error(
      `${file} is missing pywal export data from kde-material-you-colors.`
    );
  }

  parsed.schemes.light = normalizeMaterialScheme(parsed.schemes.light, "light");
  parsed.schemes.dark = normalizeMaterialScheme(parsed.schemes.dark, "dark");
  parsed.pywal.light = normalizePywalScheme(parsed.pywal.light, "light");
  parsed.pywal.dark = normalizePywalScheme(parsed.pywal.dark, "dark");

  for (const variant of ["light", "dark"] as const) {
    for (let index = 0; index < 16; index++) {
      if (!parsed.pywal[variant].colors[`color${index}`]) {
        throw new Error(`pywal.${variant}.colors.color${index} is required.`);
      }
    }
  }

  return parsed;
}

export function exportFilePath(colorsPath: string | undefined): string {
  return resolveColorsPath(colorsPath);
}
