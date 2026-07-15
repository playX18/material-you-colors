import * as vscode from "vscode";

const GLOBAL = vscode.ConfigurationTarget.Global;
const MAX_RETRIES = 6;
const BASE_DELAY_MS = 75;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isSettingsConflictError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes("newer") ||
    message.includes("Unable to write into user settings")
  );
}

/**
 * Update a user setting, re-reading the latest value on conflict.
 * VS Code rejects writes when settings.json changed since the last read.
 */
export async function updateGlobalSetting<T>(
  section: string,
  key: string,
  merge: (current: T) => T
): Promise<void> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const config = vscode.workspace.getConfiguration(section);
      const current = (config.get<T>(key) ?? ({} as T));
      await config.update(key, merge(current), GLOBAL);
      return;
    } catch (err) {
      lastError = err;
      if (!isSettingsConflictError(err) || attempt === MAX_RETRIES - 1) {
        throw err;
      }
      await delay(BASE_DELAY_MS * (attempt + 1));
    }
  }

  throw lastError;
}

export async function updateGlobalValue<T>(
  section: string,
  key: string,
  value: T
): Promise<void> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const config = vscode.workspace.getConfiguration(section);
      const current = config.get<T>(key);
      if (current === value) {
        return;
      }
      await config.update(key, value, GLOBAL);
      return;
    } catch (err) {
      lastError = err;
      if (!isSettingsConflictError(err) || attempt === MAX_RETRIES - 1) {
        throw err;
      }
      await delay(BASE_DELAY_MS * (attempt + 1));
    }
  }

  throw lastError;
}
