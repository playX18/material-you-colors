import { darken, ensureContrast, lighten, mixOklab } from "./colors";
import type { MaterialYouScheme, PywalScheme } from "./material-you";

type TokenColor = { foreground: string; fontStyle?: string };

export interface Theme {
  workbench: Record<string, string>;
  tokens: Record<string, string | TokenColor>;
  semanticTokens: {
    enabled: true;
    rules: Record<string, string | TokenColor>;
  };
}

const ANSI_NAMES = [
  "terminal.ansiBlack",
  "terminal.ansiRed",
  "terminal.ansiGreen",
  "terminal.ansiYellow",
  "terminal.ansiBlue",
  "terminal.ansiMagenta",
  "terminal.ansiCyan",
  "terminal.ansiWhite",
  "terminal.ansiBrightBlack",
  "terminal.ansiBrightRed",
  "terminal.ansiBrightGreen",
  "terminal.ansiBrightYellow",
  "terminal.ansiBrightBlue",
  "terminal.ansiBrightMagenta",
  "terminal.ansiBrightCyan",
  "terminal.ansiBrightWhite",
];

function schemeColor(
  scheme: MaterialYouScheme,
  key: string,
  fallback: string
): string {
  return scheme[key] ?? fallback;
}

function tokenColor(color: string): TokenColor {
  return { foreground: color };
}

function terminalColors(terminal: PywalScheme): Record<string, string> {
  const ansi: Record<string, string> = {};
  for (let i = 0; i < 16; i++) {
    ansi[ANSI_NAMES[i]] = terminal.colors[`color${i}`];
  }
  return ansi;
}

function syntaxColors(
  terminal: PywalScheme,
  scheme: MaterialYouScheme,
  background: string,
  onSurface: string
): {
  c1: string;
  c2: string;
  c3: string;
  c4: string;
  c5: string;
  c6: string;
  c7: string;
  comment: string;
} {
  const readable = (color: string) =>
    ensureContrast(color, background, 4.5, onSurface);
  const fg = schemeColor(scheme, "onSurface", scheme.onBackground);
  return {
    c1: readable(terminal.colors.color1 ?? scheme.primary),
    c2: readable(terminal.colors.color2 ?? scheme.tertiary),
    c3: readable(terminal.colors.color3 ?? scheme.secondary),
    c4: readable(terminal.colors.color4 ?? scheme.primaryContainer),
    c5: readable(terminal.colors.color5 ?? scheme.tertiary),
    c6: readable(terminal.colors.color6 ?? scheme.secondary),
    c7: readable(terminal.colors.color7 ?? scheme.onSurfaceVariant ?? fg),
    comment: readable(terminal.colors.color8 ?? scheme.outline ?? fg),
  };
}

/**
 * Build a VS Code theme from KDE Material You Colors export data.
 * Workbench colors follow Material You roles; syntax/terminal use the
 * pywal section from the same export (not ~/.cache/wal).
 */
export function buildTheme(
  scheme: MaterialYouScheme,
  terminal: PywalScheme,
  dark: boolean
): Theme {
  const bg = schemeColor(scheme, "surface", scheme.background);
  const fg = schemeColor(scheme, "onSurface", scheme.onBackground);
  const muted = schemeColor(scheme, "onSurfaceVariant", scheme.outline);
  const surface = schemeColor(scheme, "surfaceContainer", bg);
  const surfaceLow = schemeColor(scheme, "surfaceContainerLow", surface);
  const surfaceHigh = schemeColor(
    scheme,
    "surfaceContainerHigh",
    scheme.surfaceContainer ?? surface
  );
  const surfaceHighest = schemeColor(
    scheme,
    "surfaceContainerHighest",
    surfaceHigh
  );
  const border = schemeColor(scheme, "outlineVariant", scheme.outline);
  const accent = scheme.primary;
  const accentFg = ensureContrast(scheme.onPrimary, accent, 4.5, fg);
  const secondary = schemeColor(scheme, "secondary", accent);
  const tertiary = schemeColor(scheme, "tertiary", secondary);
  const error = schemeColor(scheme, "error", accent);
  const errorContainer = schemeColor(scheme, "errorContainer", surfaceHigh);
  const onError = ensureContrast(
    schemeColor(scheme, "onError", accentFg),
    error,
    4.5,
    fg
  );
  const onErrorContainer = ensureContrast(
    schemeColor(scheme, "onErrorContainer", fg),
    errorContainer,
    4.5,
    fg
  );
  const accentHover = dark ? lighten(accent, 0.08) : darken(accent, 0.08);
  const hover = surfaceHigh;
  const selection = mixOklab(bg, accent, 0.35);
  const selectionForeground = ensureContrast(fg, selection, 4.5, fg);

  const { c1, c2, c3, c4, c5, c6, c7, comment } = syntaxColors(
    terminal,
    scheme,
    bg,
    fg
  );

  const workbench: Record<string, string> = {
    "editor.background": bg,
    "editor.foreground": fg,
    "editorCursor.foreground": terminal.special.cursor,
    "editorCursor.background": bg,
    "editorGutter.background": bg,
    "editorLineNumber.foreground": muted,
    "editorLineNumber.activeForeground": fg,
    "editor.selectionBackground": selection,
    "editor.selectionForeground": selectionForeground,
    "editor.selectionHighlightBackground": mixOklab(bg, accent, 0.2),
    "editor.findMatchBackground": mixOklab(bg, scheme.primaryContainer, 0.45),
    "editor.findMatchHighlightBackground": mixOklab(
      bg,
      scheme.primaryContainer,
      0.28
    ),
    "editorWidget.background": surface,
    "editorWidget.border": border,
    "editorSuggestWidget.background": surface,
    "editorSuggestWidget.border": border,
    "editorSuggestWidget.selectedBackground": mixOklab(surface, accent, 0.28),
    "editorHoverWidget.background": surfaceHigh,
    "editorHoverWidget.border": border,
    "editorCodeLens.foreground": muted,
    "editorLink.activeForeground": accent,
    "editorWhitespace.foreground": mixOklab(bg, muted, 0.35),
    "editorIndentGuide.background1": mixOklab(bg, muted, 0.25),
    "editorIndentGuide.activeBackground1": mixOklab(bg, accent, 0.55),
    "editorInlayHint.background": mixOklab(bg, surfaceHigh, 0.75),
    "editorInlayHint.foreground": muted,
    "editorStickyScroll.background": surface,
    "editorStickyScrollHover.background": surfaceHigh,
    "editorBracketMatch.background": mixOklab(bg, accent, 0.22),
    "editorBracketMatch.border": accent,
    "editorError.foreground": error,
    "editorWarning.foreground": tertiary,
    "editorInfo.foreground": secondary,
    "editorHint.foreground": muted,
    "editorOverviewRuler.errorForeground": error,
    "editorOverviewRuler.warningForeground": tertiary,
    "editorOverviewRuler.infoForeground": secondary,
    "editorGutter.addedBackground": secondary,
    "editorGutter.modifiedBackground": accent,
    "editorGutter.deletedBackground": error,
    "diffEditor.insertedTextBackground": mixOklab(bg, secondary, 0.25),
    "diffEditor.removedTextBackground": mixOklab(bg, error, 0.25),

    "focusBorder": accent,
    "foreground": fg,
    "widget.border": border,
    "widget.shadow": mixOklab(bg, fg, dark ? 0.12 : 0.06),

    "activityBar.background": surface,
    "activityBar.foreground": fg,
    "activityBar.inactiveForeground": muted,
    "activityBar.activeBorder": accent,
    "activityBarBadge.background": accent,
    "activityBarBadge.foreground": accentFg,

    "sideBar.background": surface,
    "sideBar.foreground": fg,
    "sideBarTitle.foreground": fg,
    "sideBarSectionHeader.background": surfaceHigh,
    "sideBarSectionHeader.foreground": fg,
    "sideBarSectionHeader.border": border,

    "list.activeSelectionBackground": accent,
    "list.activeSelectionForeground": accentFg,
    "list.inactiveSelectionBackground": mixOklab(surface, accent, 0.22),
    "list.hoverBackground": hover,
    "list.highlightForeground": accent,
    "list.focusOutline": accent,
    "list.inactiveFocusBackground": mixOklab(surface, accent, 0.17),
    "tree.indentGuidesStroke": mixOklab(surface, border, 0.65),
    "tree.inactiveIndentGuidesStroke": mixOklab(surface, border, 0.4),

    "statusBar.background": surfaceHighest,
    "statusBar.foreground": fg,
    "statusBar.debuggingBackground": error,
    "statusBar.debuggingForeground": onError,
    "statusBarItem.hoverBackground": hover,
    "statusBarItem.prominentBackground": mixOklab(surfaceHighest, accent, 0.35),

    "titleBar.activeBackground": surface,
    "titleBar.activeForeground": fg,
    "titleBar.inactiveBackground": surface,
    "titleBar.inactiveForeground": muted,

    "tab.activeBackground": bg,
    "tab.activeForeground": fg,
    "tab.inactiveBackground": surfaceLow,
    "tab.inactiveForeground": muted,
    "tab.activeBorderTop": accent,
    "tab.border": border,
    "editorGroup.border": border,
    "editorGroupHeader.tabsBackground": surface,
    "breadcrumb.background": surface,
    "breadcrumb.foreground": muted,
    "breadcrumb.activeSelectionForeground": fg,
    "minimap.background": bg,

    "button.background": accent,
    "button.foreground": accentFg,
    "button.hoverBackground": accentHover,

    "input.background": surface,
    "input.foreground": fg,
    "input.border": border,
    "inputOption.activeBorder": accent,
    "inputValidation.errorBackground": errorContainer,
    "inputValidation.errorForeground": onErrorContainer,
    "inputValidation.infoBackground": surface,

    "dropdown.background": surface,
    "dropdown.foreground": fg,
    "dropdown.border": border,

    "menu.background": surfaceHigh,
    "menu.foreground": fg,
    "menu.selectionBackground": mixOklab(surfaceHigh, accent, 0.28),
    "menu.selectionForeground": fg,
    "menu.separatorBackground": border,

    "quickInput.background": surface,
    "quickInput.foreground": fg,
    "quickInputList.focusBackground": mixOklab(surface, accent, 0.28),
    "quickInputList.focusForeground": fg,

    "panel.background": surface,
    "panel.border": border,
    "panelTitle.activeBorder": accent,
    "panelTitle.activeForeground": fg,

    "peekView.border": accent,
    "peekViewEditor.background": bg,
    "peekViewEditor.matchHighlightBackground": mixOklab(bg, accent, 0.35),
    "peekViewResult.background": surface,
    "peekViewResult.selectionBackground": mixOklab(surface, accent, 0.28),

    "notificationCenterHeader.background": surfaceHigh,
    "notifications.background": surface,
    "notifications.foreground": fg,
    "notificationLink.foreground": accent,

    "scrollbarSlider.background": mixOklab(surfaceHigh, fg, 0.22),
    "scrollbarSlider.hoverBackground": mixOklab(surfaceHigh, fg, 0.35),
    "scrollbarSlider.activeBackground": mixOklab(surfaceHigh, accent, 0.5),

    "badge.background": accent,
    "badge.foreground": accentFg,

    "terminal.background": terminal.special.background,
    "terminal.foreground": terminal.special.foreground,
    "terminalCursor.foreground": terminal.special.cursor,
    ...terminalColors(terminal),
  };

  const tokens: Record<string, string | TokenColor> = {
    comments: { foreground: comment, fontStyle: "italic" },
    keywords: tokenColor(c1),
    strings: tokenColor(c2),
    numbers: tokenColor(c3),
    types: tokenColor(c4),
    functions: tokenColor(c5),
    variables: tokenColor(c6),
    constants: tokenColor(c7),
  };

  const semanticTokens: Theme["semanticTokens"] = {
    enabled: true,
    rules: {
      comment: { foreground: comment, fontStyle: "italic" },
      keyword: c1,
      macro: c1,
      string: c2,
      regexp: c2,
      number: c3,
      type: c4,
      class: c4,
      interface: c4,
      enum: c4,
      namespace: c4,
      function: c5,
      method: c5,
      decorator: c5,
      variable: c6,
      parameter: c6,
      property: c6,
      enumMember: c7,
    },
  };

  return { workbench, tokens, semanticTokens };
}

export function themeKeys(theme: Theme): string[] {
  return [
    ...Object.keys(theme.workbench),
    ...Object.keys(theme.tokens),
    ...Object.keys(theme.semanticTokens.rules),
  ];
}
